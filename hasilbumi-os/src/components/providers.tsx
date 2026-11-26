"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useApi } from "@/lib/client";

export type Warehouse = { id: string; name: string; location: string | null; lat: number | null; lng: number | null };
export type Commodity = { id: string; name: string; color: string };
export type Contact = { id: string; name: string; type: string; phone: string | null; location: string | null };
export type LiteSetting = "auto" | "on" | "off";

type Ctx = {
  warehouseId: string | null;
  setWarehouseId: (id: string | null) => void;
  warehouses: Warehouse[];
  commodities: Commodity[];
  contacts: Contact[];
  payers: string[];
  settings: Record<string, string>;
  lite: boolean;
  liteSetting: LiteSetting;
  setLiteSetting: (s: LiteSetting) => void;
  liteReason: string;
  toast: (msg: string, kind?: "ok" | "err") => void;
};

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp di luar AppProvider");
  return c;
};

const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
};

/** Deteksi HP lemah → Mode Ringan otomatis. */
function detectWeakDevice(): string {
  if (typeof window === "undefined") return "";
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return "Hemat data aktif";
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "Animasi dikurangi di HP";
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return `RAM ${nav.deviceMemory} GB`;
  if ((nav.hardwareConcurrency ?? 8) <= 4 && (nav.deviceMemory ?? 4) <= 4) return "Prosesor terbatas";
  try {
    const c = document.createElement("canvas");
    if (!(c.getContext("webgl2") || c.getContext("webgl"))) return "WebGL tidak tersedia";
  } catch {
    return "WebGL tidak tersedia";
  }
  return "";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [warehouseId, setW] = useState<string | null>(null);
  const [liteSetting, setLite] = useState<LiteSetting>("auto");
  const [weak, setWeak] = useState("");
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: "ok" | "err" }[]>([]);

  useEffect(() => {
    setW(read("hb_wh"));
    setLite((read("hb_lite") as LiteSetting) || "auto");
    setWeak(detectWeakDevice());
  }, []);

  const { data: warehouses = [] } = useApi<Warehouse[]>("/api/data/warehouse");
  const { data: commodities = [] } = useApi<Commodity[]>("/api/data/commodity");
  const { data: contacts = [] } = useApi<Contact[]>("/api/data/contact");
  const { data: settings = {} } = useApi<Record<string, string>>("/api/settings");

  // gudang tersimpan sudah dihapus → kembali ke "Semua"
  useEffect(() => {
    if (warehouseId && warehouses.length && !warehouses.some((w) => w.id === warehouseId)) setW(null);
  }, [warehouses, warehouseId]);

  const lite = liteSetting === "on" || (liteSetting === "auto" && !!weak);
  useEffect(() => {
    document.documentElement.classList.toggle("lite", lite);
  }, [lite]);

  const toast = useCallback((msg: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "err" ? 5000 : 2600);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      warehouseId,
      setWarehouseId: (id) => {
        setW(id);
        write("hb_wh", id);
      },
      warehouses,
      commodities,
      contacts,
      settings,
      payers: (settings.payers || "Kas Gudang,Bos,Cici")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      lite,
      liteSetting,
      setLiteSetting: (s) => {
        setLite(s);
        write("hb_lite", s);
      },
      liteReason: liteSetting === "on" ? "Dinyalakan manual" : weak,
      toast,
    }),
    [warehouseId, warehouses, commodities, contacts, settings, lite, liteSetting, weak, toast],
  );

  return (
    <AppCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10 }}
              className={`glass-strong pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm font-medium ${
                t.kind === "err" ? "border-danger/50 text-red-200" : "text-neon"
              }`}
            >
              {t.kind === "err" ? "⚠️ " : "✅ "}
              {t.msg}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppCtx.Provider>
  );
}

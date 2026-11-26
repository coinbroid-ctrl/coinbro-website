"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useApp } from "./providers";
import { cx, Fab, Sheet } from "./ui";
import { AIComposer } from "./ai-composer";

const NAV = [
  { href: "/", label: "Beranda", icon: "🏠" },
  { href: "/catat", label: "Catat", icon: "📦" },
  { href: "/kas", label: "Kas", icon: "💰" },
  { href: "/rekap", label: "Rekap", icon: "📊" },
  { href: "/lainnya", label: "Lainnya", icon: "☰" },
];

export function WarehouseSelect({ className }: { className?: string }) {
  const { warehouses, warehouseId, setWarehouseId } = useApp();
  return (
    <select
      aria-label="Pilih gudang"
      value={warehouseId ?? ""}
      onChange={(e) => setWarehouseId(e.target.value || null)}
      className={cx(
        "h-10 max-w-[46vw] truncate rounded-full border border-neon/30 bg-black/40 pl-3 pr-8 text-sm font-semibold text-neon outline-none",
        className,
      )}
    >
      <option value="">🌐 Semua Gudang</option>
      {warehouses.map((w) => (
        <option key={w.id} value={w.id}>
          🏚️ {w.name}
        </option>
      ))}
    </select>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [aiOpen, setAiOpen] = useState(false);
  const { lite } = useApp();
  if (path.startsWith("/masuk")) return <>{children}</>;
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <header className="glass-strong sticky top-0 z-30 flex items-center justify-between gap-2 rounded-b-3xl px-4 py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-neon to-gold text-lg text-[#06120a] neon-ring">🌿</span>
          <span className="leading-tight">
            <span className="block whitespace-nowrap text-[15px] font-extrabold tracking-tight">
              HasilBumi <span className="neon-text">OS</span>
            </span>
            <span className="block text-[10px] uppercase tracking-[0.2em] text-muted">{lite ? "mode ringan" : "gudang digital"}</span>
          </span>
        </Link>
        <WarehouseSelect />
      </header>

      <motion.main
        key={path}
        initial={lite ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="px-4 pb-32 pt-4"
      >
        {children}
      </motion.main>

      {!path.startsWith("/tanya") && !path.startsWith("/catat") && (
        <Fab onClick={() => setAiOpen(true)} label="Catat pakai AI">
          ✨
        </Fab>
      )}
      <Sheet open={aiOpen} onClose={() => setAiOpen(false)} title="✨ Catat pakai AI">
        <AIComposer onSaved={() => setAiOpen(false)} />
      </Sheet>

      <nav className="glass-strong pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg rounded-t-3xl">
        <ul className="grid grid-cols-5">
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
            return (
              <li key={n.href}>
                <Link href={n.href} className="relative flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold">
                  {active && <motion.span layoutId="nav-dot" className="absolute top-1 h-1 w-8 rounded-full bg-neon shadow-[0_0_12px_#9be15d]" />}
                  <span className={cx("text-xl transition", active ? "scale-110" : "opacity-60 grayscale")}>{n.icon}</span>
                  <span className={active ? "text-neon" : "text-muted"}>{n.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

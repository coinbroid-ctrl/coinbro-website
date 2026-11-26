"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useApi } from "@/lib/client";
import type { GeoArc, GeoPoint } from "@/lib/geo";
import { useApp } from "@/components/providers";
import { Card, PageTitle, Skeleton } from "@/components/ui";

const Globe = dynamic(() => import("@/components/three/globe"), { ssr: false, loading: () => <Skeleton className="h-full w-full" /> });
const COLOR = { gudang: "#e8c15a", supplier: "#9be15d", pembeli: "#3ff5a0", tujuan: "#ff8a5b" } as const;
const LABEL = { gudang: "Gudang", supplier: "Pengepul/Supplier", pembeli: "Pembeli", tujuan: "Tujuan kirim" } as const;

export default function PetaPage() {
  const { lite } = useApp();
  const { data } = useApi<{ points: GeoPoint[]; arcs: GeoArc[] }>("/api/geo");
  const [sel, setSel] = useState<GeoPoint | null>(null);
  return (
    <div className="space-y-4">
      <PageTitle title="Peta Jaringan" sub="Lokasi gudang, supplier & tujuan pengiriman" />
      {!lite && (
        <div className="glass relative isolate h-[400px] overflow-hidden rounded-3xl">
          {data ? <Globe points={data.points} arcs={data.arcs} onSelect={setSel} /> : <Skeleton className="h-full" />}
          {sel && (
            <div className="glass-strong absolute bottom-3 left-3 right-3 rounded-2xl p-3 text-sm">
              <b style={{ color: COLOR[sel.kind] }}>{LABEL[sel.kind]}</b> · {sel.name}
              {sel.sub && <div className="text-xs text-muted">{sel.sub}</div>}
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-3 text-xs">
        {Object.entries(LABEL).map(([k, v]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full" style={{ background: COLOR[k as keyof typeof COLOR] }} />
            {v}
          </span>
        ))}
      </div>
      <div className="space-y-2">
        {data?.points.map((p) => (
          <Card key={p.kind + p.id} className="flex items-center justify-between p-3" onClick={() => setSel(p)}>
            <div>
              <div className="font-semibold">{p.name}</div>
              <div className="text-xs text-muted">
                {LABEL[p.kind]} {p.sub ? "· " + p.sub : ""}
              </div>
            </div>
            <a
              href={`https://www.google.com/maps?q=${p.lat},${p.lng}`}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-neon"
            >
              🗺️ Maps
            </a>
          </Card>
        ))}
        {data && !data.points.length && <div className="text-sm text-muted">Isi lokasi gudang/kontak (mis. “Palu”, “Surabaya”) agar muncul di peta.</div>}
      </div>
    </div>
  );
}

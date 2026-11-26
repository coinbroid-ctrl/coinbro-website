"use client";
import { useState } from "react";
import { api, qs, refreshAll, useApi } from "@/lib/client";
import { ENTITY_LABEL, tgl } from "@/lib/format";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, PageTitle, Segmented, Skeleton } from "@/components/ui";
import { diffAudit } from "@/components/records";

type Audit = { id: string; at: string; entity: string; entityId: string; action: string; before: string | null; after: string | null; source: string };
const TONE = { CREATE: "neon", UPDATE: "gold", DELETE: "danger", RESTORE: "warn" } as const;
const LBL: Record<string, string> = { CREATE: "Dibuat", UPDATE: "Diedit", DELETE: "Dihapus", RESTORE: "Dipulihkan" };

function describe(a: Audit) {
  const o = JSON.parse(a.after ?? a.before ?? "{}");
  return [o.name, o.category, o.destination, o.netKg !== undefined ? `${o.sacks} krg ${o.netKg} kg` : null, o.amount !== undefined ? `Rp${Math.round(o.amount).toLocaleString("id-ID")}` : null]
    .filter(Boolean)
    .join(" · ");
}

export default function RiwayatPage() {
  const { toast } = useApp();
  const [action, setAction] = useState("");
  const { data } = useApi<Audit[]>("/api/audit" + qs({ action, limit: 300 }));
  const restore = async (a: Audit) => {
    try {
      await api(`/api/data/${a.entity}/${a.entityId}/restore`, { method: "POST" });
      toast("Data dipulihkan");
      refreshAll();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };
  return (
    <div className="space-y-4">
      <PageTitle title="Riwayat Perubahan" sub="Semua catatan lama tersimpan — tidak ada yang hilang" />
      <Segmented
        value={action || "ALL"}
        onChange={(v) => setAction(v === "ALL" ? "" : v)}
        options={[
          { value: "ALL", label: "Semua" },
          { value: "UPDATE", label: "Edit" },
          { value: "DELETE", label: "Hapus" },
        ]}
      />
      {!data ? (
        <Skeleton className="h-40" />
      ) : (
        data.map((a) => (
          <Card key={a.id} className="space-y-1.5 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge tone={TONE[a.action as keyof typeof TONE] ?? "muted"}>{LBL[a.action] ?? a.action}</Badge>
                <span className="text-sm font-semibold">{ENTITY_LABEL[a.entity] ?? a.entity}</span>
              </div>
              <span className="text-[11px] text-muted">{tgl(a.at, true)}</span>
            </div>
            <div className="text-sm text-white/80">{describe(a)}</div>
            {a.action === "UPDATE" &&
              diffAudit(a).map((d) => (
                <div key={d.key} className="text-xs text-white/70">
                  {d.key}: <span className="text-red-300 line-through">{String(d.from ?? "-")}</span> → <span className="text-neon">{String(d.to ?? "-")}</span>
                </div>
              ))}
            <div className="flex items-center justify-between text-[11px] text-muted">
              <span>sumber: {a.source}</span>
              {a.action === "DELETE" && (
                <Button size="sm" variant="outline" onClick={() => restore(a)}>
                  ↩️ Pulihkan
                </Button>
              )}
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

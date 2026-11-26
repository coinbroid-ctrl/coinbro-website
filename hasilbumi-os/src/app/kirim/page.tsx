"use client";
import { useState } from "react";
import { api, qs, refreshAll, useApi } from "@/lib/client";
import { SHIPMENT_STATUS, SHIPMENT_STATUS_LABEL, kg, num, tgl, waLink } from "@/lib/format";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, Empty, PageTitle, Sheet, Skeleton } from "@/components/ui";
import { EntityForm } from "@/components/form";
import { shipmentFields } from "@/components/fields";
import { RecordSheet, type AnyRow } from "@/components/records";

const TONE: Record<string, "neon" | "gold" | "warn" | "danger" | "muted"> = { DISIAPKAN: "muted", DIMUAT: "warn", DIJALAN: "gold", SAMPAI: "neon", BATAL: "danger" };

export default function KirimPage() {
  const { warehouseId, toast } = useApp();
  const { data } = useApi<AnyRow[]>("/api/data/shipment" + qs({ warehouseId }));
  const [add, setAdd] = useState(false);
  const [alsoOut, setAlsoOut] = useState(true);
  const [edit, setEdit] = useState<AnyRow | null>(null);

  const setStatus = async (s: AnyRow, status: string) => {
    try {
      await api(`/api/data/shipment/${s.id}`, { method: "PATCH", json: { status } });
      toast(`Status: ${SHIPMENT_STATUS_LABEL[status]}`);
      refreshAll();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };

  return (
    <div className="space-y-4">
      <PageTitle title="Pengiriman" sub="Truk / kontainer, sopir, tujuan, status" right={<Button onClick={() => setAdd(true)}>＋ Kirim</Button>} />
      {!data ? (
        <Skeleton className="h-40" />
      ) : !data.length ? (
        <Empty icon="🚚" title="Belum ada pengiriman" />
      ) : (
        data.map((s) => {
          const idx = SHIPMENT_STATUS.indexOf(s.status);
          const next = s.status !== "BATAL" && idx < 3 ? SHIPMENT_STATUS[idx + 1] : null;
          return (
            <Card key={s.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2" onClick={() => setEdit(s)}>
                <div className="min-w-0">
                  <div className="truncate font-bold">
                    {s.vehicle === "Kontainer" ? "📦" : "🚚"} {s.warehouse?.name} → {s.destination}
                  </div>
                  <div className="truncate text-xs text-muted">
                    {tgl(s.date)} · {s.vehicle} {s.plate ?? ""} {s.driver ? "· " + s.driver.name : ""}
                  </div>
                  <div className="mt-1 text-sm">
                    {s.commodity?.name ?? "Barang"} · {num(s.sacks)} krg · <b className="text-gold">{kg(s.weightKg)}</b>
                  </div>
                </div>
                <Badge tone={TONE[s.status]}>{SHIPMENT_STATUS_LABEL[s.status]}</Badge>
              </div>
              <div className="flex gap-1">
                {SHIPMENT_STATUS.slice(0, 4).map((st, i) => (
                  <div key={st} className={`h-1.5 flex-1 rounded-full ${s.status !== "BATAL" && i <= idx ? "bg-neon shadow-[0_0_8px_#9be15d]" : "bg-white/10"}`} />
                ))}
              </div>
              <div className="flex gap-2">
                {next && (
                  <Button size="sm" className="flex-1" onClick={() => setStatus(s, next)}>
                    → {SHIPMENT_STATUS_LABEL[next]}
                  </Button>
                )}
                {s.driver?.phone && (
                  <a className="flex-1" href={waLink(s.driver.phone, `Pak ${s.driver.name}, posisi truk ${s.plate ?? ""} ke ${s.destination} sudah di mana?`)} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="ghost" className="w-full">💬 Sopir</Button>
                  </a>
                )}
              </div>
            </Card>
          );
        })
      )}
      <Sheet open={add} onClose={() => setAdd(false)} title="Pengiriman baru">
        <EntityForm
          entity="shipment"
          fields={shipmentFields}
          initial={{ warehouseId: warehouseId ?? "", vehicle: "Truk", status: "DISIAPKAN" }}
          extra={
            <label className="flex items-center gap-3 rounded-2xl bg-white/5 p-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[#9be15d]" checked={alsoOut} onChange={(e) => setAlsoOut(e.target.checked)} />
              Sekaligus catat sebagai <b>barang keluar</b> (mengurangi stok)
            </label>
          }
          onDone={async (row) => {
            const s = row as AnyRow;
            if (alsoOut && s.commodityId) {
              try {
                await api("/api/data/movement", {
                  method: "POST",
                  json: { date: s.date, direction: "OUT", warehouseId: s.warehouseId, commodityId: s.commodityId, sacks: s.sacks, grossKg: s.weightKg, netKg: s.weightKg, notes: `Pengiriman ${s.vehicle} ${s.plate ?? ""} → ${s.destination}` },
                });
                refreshAll();
              } catch (e) {
                toast("Pengiriman tersimpan, tapi barang keluar gagal: " + (e as Error).message, "err");
              }
            } else if (alsoOut) toast("Pilih komoditas agar barang keluar ikut tercatat", "err");
            setAdd(false);
          }}
        />
      </Sheet>
      <RecordSheet entity="shipment" row={edit} fields={shipmentFields} title="Edit pengiriman" onClose={() => setEdit(null)} />
    </div>
  );
}

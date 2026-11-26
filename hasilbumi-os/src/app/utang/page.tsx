"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, qs, refreshAll, useApi } from "@/lib/client";
import { rupiah, tgl, waLink, KAS_GUDANG } from "@/lib/format";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, Empty, PageTitle, Segmented, Sheet, Skeleton } from "@/components/ui";
import { EntityForm } from "@/components/form";
import { debtFields, paymentFields } from "@/components/fields";
import { AuditTrail, type AnyRow } from "@/components/records";

type Kind = "UTANG" | "PIUTANG";

function UtangInner() {
  const sp = useSearchParams();
  const { warehouseId, payers, toast } = useApp();
  const [tab, setTab] = useState<Kind>("UTANG");
  const [status, setStatus] = useState<"BELUM" | "LUNAS" | "SEMUA">("BELUM");
  const [add, setAdd] = useState(false);
  const [sel, setSel] = useState<AnyRow | null>(null);
  const [mode, setMode] = useState<"pay" | "edit">("pay");
  useEffect(() => {
    if (sp.get("tab") === "PIUTANG") setTab("PIUTANG");
  }, [sp]);
  const { data } = useApi<AnyRow[]>("/api/data/debt" + qs({ warehouseId, kind: tab }));
  const rows = (data ?? []).filter((d) => (status === "SEMUA" ? true : status === "LUNAS" ? d.status === "LUNAS" : d.status !== "LUNAS"));
  const totalOpen = (data ?? []).filter((d) => d.status !== "LUNAS").reduce((s, d) => s + d.remaining, 0);
  const current = sel ? (data ?? []).find((d) => d.id === sel.id) ?? sel : null;

  const delPayment = async (id: string) => {
    try {
      await api(`/api/data/payment/${id}`, { method: "DELETE" });
      toast("Cicilan dihapus (bisa dipulihkan di Riwayat)");
      await refreshAll();
    } catch (e) {
      toast((e as Error).message, "err");
    }
  };
  const delDebt = async () => {
    if (!current || !confirm("Hapus catatan ini? (soft delete, bisa dipulihkan)")) return;
    await api(`/api/data/debt/${current.id}`, { method: "DELETE" });
    await refreshAll();
    setSel(null);
    toast("Dihapus");
  };

  return (
    <div className="space-y-4">
      <PageTitle title="Utang & Piutang" sub="Lengkap dengan cicilan & status lunas" />
      <Segmented value={tab} onChange={setTab} options={[{ value: "UTANG", label: "Utang saya" }, { value: "PIUTANG", label: "Piutang pembeli" }]} />
      <Card className="flex items-center justify-between">
        <div>
          <div className="text-xs text-muted">{tab === "UTANG" ? "Total utang ke pengepul (belum lunas)" : "Total piutang (belum dibayar)"}</div>
          <div className={`text-2xl font-extrabold ${tab === "UTANG" ? "text-red-300" : "text-gold"}`}>{rupiah(totalOpen)}</div>
        </div>
        <Button onClick={() => setAdd(true)}>＋ Baru</Button>
      </Card>
      <Segmented value={status} onChange={setStatus} options={[{ value: "BELUM", label: "Belum lunas" }, { value: "LUNAS", label: "Lunas" }, { value: "SEMUA", label: "Semua" }]} />
      <div className="space-y-2">
        {!data ? (
          <Skeleton className="h-32" />
        ) : !rows.length ? (
          <Empty icon="🧾" title="Tidak ada data" />
        ) : (
          rows.map((d) => {
            const pct = Math.min(100, (d.paid / d.amount) * 100);
            const overdue = d.dueDate && d.status !== "LUNAS" && new Date(d.dueDate) < new Date();
            return (
              <Card key={d.id} onClick={() => (setSel(d), setMode("pay"))} className="space-y-2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-bold">{d.contact?.name}</div>
                    <div className="truncate text-xs text-muted">
                      {tgl(d.date)}
                      {d.description ? " · " + d.description : ""}
                    </div>
                  </div>
                  {d.status === "LUNAS" ? <Badge>LUNAS</Badge> : overdue ? <Badge tone="danger">Lewat tempo</Badge> : <Badge tone="warn">Belum lunas</Badge>}
                </div>
                <div className="h-2 rounded-full bg-white/5">
                  <div className="h-2 rounded-full bg-gradient-to-r from-neon to-gold" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">
                    Dibayar {rupiah(d.paid)} / {rupiah(d.amount)}
                  </span>
                  <b className={d.remaining > 0 ? "text-red-300" : "text-neon"}>Sisa {rupiah(d.remaining)}</b>
                </div>
              </Card>
            );
          })
        )}
      </div>

      <Sheet open={add} onClose={() => setAdd(false)} title={tab === "UTANG" ? "Utang baru" : "Piutang baru"}>
        <EntityForm key={tab} entity="debt" fields={debtFields(tab)} initial={{ kind: tab, warehouseId: warehouseId ?? "" }} transform={(v) => ({ ...v, kind: tab })} onDone={() => setAdd(false)} />
      </Sheet>

      <Sheet open={!!current} onClose={() => setSel(null)} title={current ? `${current.kind === "UTANG" ? "Utang ke" : "Piutang"} ${current.contact?.name}` : ""}>
        {current && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <Card className="p-2.5">
                <div className="text-[11px] text-muted">Total</div>
                <div className="text-sm font-bold">{rupiah(current.amount, { short: true })}</div>
              </Card>
              <Card className="p-2.5">
                <div className="text-[11px] text-muted">Dibayar</div>
                <div className="text-sm font-bold text-neon">{rupiah(current.paid, { short: true })}</div>
              </Card>
              <Card className="p-2.5">
                <div className="text-[11px] text-muted">Sisa</div>
                <div className="text-sm font-bold text-red-300">{rupiah(current.remaining, { short: true })}</div>
              </Card>
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-muted">Cicilan</div>
              {!current.payments?.length && <div className="text-sm text-muted">Belum ada cicilan.</div>}
              {current.payments?.map((p: AnyRow, i: number) => (
                <div key={p.id} className="flex items-center justify-between rounded-2xl bg-white/5 px-3 py-2 text-sm">
                  <span>
                    #{i + 1} · {tgl(p.date)} {p.paidBy !== KAS_GUDANG && <Badge tone="warn">{p.paidBy}</Badge>}
                    {p.note ? <span className="text-muted"> · {p.note}</span> : null}
                  </span>
                  <span className="flex items-center gap-3">
                    <b>{rupiah(p.amount)}</b>
                    <button onClick={() => delPayment(p.id)} className="text-red-300" aria-label="Hapus cicilan">
                      🗑️
                    </button>
                  </span>
                </div>
              ))}
            </div>
            <Segmented value={mode} onChange={setMode} options={[{ value: "pay", label: "＋ Catat cicilan" }, { value: "edit", label: "✏️ Edit" }]} />
            {mode === "pay" ? (
              current.status === "LUNAS" ? (
                <div className="rounded-2xl bg-neon/10 p-3 text-center text-sm text-neon">✅ Sudah lunas</div>
              ) : (
                <EntityForm
                  key={"pay" + current.id + current.payments?.length}
                  entity="payment"
                  endpoint="/api/debts/pay"
                  fields={paymentFields(payers, current.kind)}
                  initial={{ debtId: current.id, amount: String(current.remaining), paidBy: KAS_GUDANG }}
                  submitLabel="Simpan cicilan"
                />
              )
            ) : (
              <EntityForm key={"edit" + current.id} entity="debt" id={current.id} fields={debtFields(current.kind)} initial={current} onDone={() => setMode("pay")} />
            )}
            <div className="grid grid-cols-2 gap-2">
              {current.contact?.phone ? (
                <a
                  href={waLink(
                    current.contact.phone,
                    current.kind === "PIUTANG"
                      ? `Halo ${current.contact.name}, mengingatkan sisa pembayaran ${rupiah(current.remaining)} (${current.description ?? "transaksi " + tgl(current.date)}). Terima kasih 🙏`
                      : `Halo ${current.contact.name}, sisa pembayaran dari kami ${rupiah(current.remaining)}. Terima kasih 🙏`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button variant="outline" className="w-full">💬 WA {current.contact.name}</Button>
                </a>
              ) : (
                <div />
              )}
              <Button variant="danger" onClick={delDebt}>🗑️ Hapus</Button>
            </div>
            <AuditTrail entity="debt" id={current.id} />
          </div>
        )}
      </Sheet>
    </div>
  );
}

export default function UtangPage() {
  return (
    <Suspense>
      <UtangInner />
    </Suspense>
  );
}

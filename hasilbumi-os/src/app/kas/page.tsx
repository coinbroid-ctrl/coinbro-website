"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { qs, useApi } from "@/lib/client";
import { clientRange, KAS_GUDANG, rupiah } from "@/lib/format";
import { useApp } from "@/components/providers";
import { AnimatedNumber, Button, Card, Empty, PageTitle, Segmented, Sheet, Skeleton } from "@/components/ui";
import { EntityForm } from "@/components/form";
import { cashFields } from "@/components/fields";
import { CashRow, RecordSheet, type AnyRow } from "@/components/records";

type Kind = "PEMASUKAN" | "PENGELUARAN" | "BIAYA";
type P = "hari" | "minggu" | "bulan" | "semua";

function KasInner() {
  const sp = useSearchParams();
  const { warehouseId, payers } = useApp();
  const [tab, setTab] = useState<"KAS" | "BIAYA">("KAS");
  const [period, setPeriod] = useState<P>("bulan");
  const [add, setAdd] = useState<Kind | null>(null);
  const [edit, setEdit] = useState<AnyRow | null>(null);
  useEffect(() => {
    if (sp.get("tab") === "BIAYA") setTab("BIAYA");
  }, [sp]);
  const range = clientRange(period);
  const { data: dash } = useApi<{ balance: { saldo: number; masuk: number; keluar: number } }>("/api/dashboard" + qs({ warehouseId }));
  const { data: rows } = useApi<AnyRow[]>("/api/data/cash" + qs({ warehouseId, ...range, kind: tab === "BIAYA" ? "BIAYA" : "" }));
  const list = useMemo(() => (rows ?? []).filter((r) => (tab === "BIAYA" ? r.kind === "BIAYA" : true)), [rows, tab]);
  const sum = (f: (r: AnyRow) => boolean) => list.filter(f).reduce((s, r) => s + r.amount, 0);
  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of list.filter((r) => r.kind === "BIAYA")) m.set(r.category, (m.get(r.category) ?? 0) + r.amount);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [list]);
  const byPayer = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of list.filter((r) => r.kind === "BIAYA")) m.set(r.paidBy, (m.get(r.paidBy) ?? 0) + r.amount);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [list]);
  const maxCat = byCat[0]?.[1] ?? 1;

  return (
    <div className="space-y-4">
      <PageTitle title="Kas & Biaya" sub="Saldo otomatis dari semua catatan" />
      <Card className="relative overflow-hidden">
        <div className="text-xs uppercase tracking-wider text-muted">Saldo kas gudang (semua waktu)</div>
        <div className={`mt-1 text-3xl font-extrabold ${dash && dash.balance.saldo < 0 ? "text-red-300" : "neon-text"}`}>
          {dash ? <AnimatedNumber value={dash.balance.saldo} format={(n) => rupiah(n)} /> : "…"}
        </div>
        {dash && (
          <div className="mt-1 text-xs text-muted">
            Masuk {rupiah(dash.balance.masuk, { short: true })} · Keluar {rupiah(dash.balance.keluar, { short: true })} (biaya yang dibayar Bos/Cici tidak mengurangi kas)
          </div>
        )}
      </Card>

      <div className="grid grid-cols-3 gap-2">
        <Button onClick={() => setAdd("PEMASUKAN")} variant="outline">⬇️ Masuk</Button>
        <Button onClick={() => setAdd("PENGELUARAN")} variant="outline">⬆️ Keluar</Button>
        <Button onClick={() => setAdd("BIAYA")} variant="gold">🧰 Biaya</Button>
      </div>

      <Segmented value={tab} onChange={setTab} options={[{ value: "KAS", label: "Semua kas" }, { value: "BIAYA", label: "Biaya operasional" }]} />
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: "hari", label: "Hari ini" },
          { value: "minggu", label: "Minggu" },
          { value: "bulan", label: "Bulan" },
          { value: "semua", label: "Semua" },
        ]}
      />

      {rows && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <Card className="p-3">
            <div className="text-[11px] text-muted">Pemasukan</div>
            <div className="font-bold text-neon">{rupiah(sum((r) => r.kind === "PEMASUKAN"), { short: true })}</div>
          </Card>
          <Card className="p-3">
            <div className="text-[11px] text-muted">Pengeluaran</div>
            <div className="font-bold text-gold">{rupiah(sum((r) => r.kind === "PENGELUARAN"), { short: true })}</div>
          </Card>
          <Card className="p-3">
            <div className="text-[11px] text-muted">Biaya</div>
            <div className="font-bold">{rupiah(sum((r) => r.kind === "BIAYA"), { short: true })}</div>
          </Card>
        </div>
      )}

      {tab === "BIAYA" && byCat.length > 0 && (
        <Card className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-muted">Biaya per kategori</div>
          {byCat.map(([k, v]) => (
            <div key={k}>
              <div className="flex justify-between text-sm">
                <span>{k}</span>
                <b>{rupiah(v)}</b>
              </div>
              <div className="mt-1 h-2 rounded-full bg-white/5">
                <div className="h-2 rounded-full bg-gradient-to-r from-neon to-gold" style={{ width: `${(v / maxCat) * 100}%` }} />
              </div>
            </div>
          ))}
          <div className="pt-2 text-xs font-bold uppercase tracking-wider text-muted">Dibayar oleh</div>
          <div className="flex flex-wrap gap-2">
            {byPayer.map(([k, v]) => (
              <span key={k} className={`rounded-full px-3 py-1 text-xs font-semibold ${k === KAS_GUDANG ? "bg-neon/15 text-neon" : "bg-warn/15 text-warn"}`}>
                {k}: {rupiah(v, { short: true })}
              </span>
            ))}
          </div>
        </Card>
      )}

      <div className="space-y-2">
        {!rows ? <Skeleton className="h-40" /> : list.length ? list.map((c) => <CashRow key={c.id} c={c} onClick={() => setEdit(c)} />) : <Empty icon="💸" title="Belum ada catatan kas di periode ini" />}
      </div>

      <Sheet open={!!add} onClose={() => setAdd(null)} title={add === "BIAYA" ? "🧰 Biaya operasional" : add === "PEMASUKAN" ? "⬇️ Pemasukan" : "⬆️ Pengeluaran"}>
        {add && (
          <EntityForm
            key={add}
            entity="cash"
            fields={cashFields(add, payers)}
            initial={{ kind: add, warehouseId: warehouseId ?? "", paidBy: KAS_GUDANG, category: add === "BIAYA" ? "Upah Buruh" : add === "PEMASUKAN" ? "Penjualan" : "Pembelian Barang" }}
            transform={(v) => ({ ...v, kind: add })}
            onDone={() => setAdd(null)}
          />
        )}
      </Sheet>
      <RecordSheet entity="cash" row={edit} fields={cashFields(edit?.kind ?? "BIAYA", payers)} title="Edit kas" onClose={() => setEdit(null)} />
    </div>
  );
}

export default function KasPage() {
  return (
    <Suspense>
      <KasInner />
    </Suspense>
  );
}

"use client";
import Link from "next/link";
import { useState } from "react";
import type { StockRow } from "@/lib/analytics";
import { qs, useApi } from "@/lib/client";
import { kg, num, rupiah } from "@/lib/format";
import { useApp } from "@/components/providers";
import { AnimatedNumber, Card, Skeleton, Stat } from "@/components/ui";
import { StockView } from "@/components/stock-view";
import { MovementRow, RecordSheet, type AnyRow } from "@/components/records";
import { movementFields } from "@/components/fields";

type Dash = {
  stock: StockRow[];
  balance: { saldo: number; masuk: number; keluar: number };
  utang: number;
  piutang: number;
  openDebtCount: number;
  today: { inKg: number; outKg: number; inSacks: number; biaya: number };
  recent: AnyRow[];
  shipActive: number;
};

const fRp = (n: number) => rupiah(n, { short: true });
const fKg = (n: number) => kg(n);

export default function Home() {
  const { warehouseId, warehouses, settings } = useApp();
  const { data } = useApi<Dash>("/api/dashboard" + qs({ warehouseId }));
  const [edit, setEdit] = useState<AnyRow | null>(null);
  const totalKg = data?.stock.reduce((s, r) => s + Math.max(0, r.netKg), 0) ?? 0;
  const totalSacks = data?.stock.reduce((s, r) => s + Math.max(0, r.sacks), 0) ?? 0;
  const wName = warehouses.find((w) => w.id === warehouseId)?.name ?? "Semua Gudang";
  const hour = new Date().getHours();
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";

  return (
    <div className="space-y-5">
      <div>
        <div className="text-sm text-muted">
          {greet}, {settings.ownerName || "Kepala Gudang"} 👋
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          <span className="neon-text">{wName}</span>
        </h1>
      </div>

      {!data ? (
        <div className="grid grid-cols-2 gap-2">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Saldo kas gudang" tone={data.balance.saldo < 0 ? "danger" : "neon"}>
            <AnimatedNumber value={data.balance.saldo} format={fRp} />
          </Stat>
          <Stat label="Total stok" tone="gold" sub={<><AnimatedNumber value={totalSacks} format={(n) => num(n)} /> karung</>}>
            <AnimatedNumber value={totalKg} format={fKg} />
          </Stat>
          <Link href="/utang">
            <Stat label="Utang ke pengepul" tone="danger" sub={`${data.openDebtCount} belum lunas`}>
              <AnimatedNumber value={data.utang} format={fRp} />
            </Stat>
          </Link>
          <Link href="/utang?tab=PIUTANG">
            <Stat label="Piutang pembeli" tone="white">
              <AnimatedNumber value={data.piutang} format={fRp} />
            </Stat>
          </Link>
        </div>
      )}

      {data && (
        <Card className="flex items-center justify-between gap-2 py-3">
          <div className="text-center">
            <div className="text-[11px] text-muted">Masuk hari ini</div>
            <div className="font-bold text-neon">{kg(data.today.inKg)}</div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-center">
            <div className="text-[11px] text-muted">Keluar hari ini</div>
            <div className="font-bold text-gold">{kg(data.today.outKg)}</div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-center">
            <div className="text-[11px] text-muted">Biaya hari ini</div>
            <div className="font-bold">{rupiah(data.today.biaya, { short: true })}</div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <Link href="/kirim" className="text-center">
            <div className="text-[11px] text-muted">Truk jalan</div>
            <div className="font-bold">🚚 {data.shipActive}</div>
          </Link>
        </Card>
      )}

      <StockView stock={data?.stock} />

      <div className="grid grid-cols-4 gap-2">
        {[
          { href: "/catat?dir=IN", icon: "📥", label: "Masuk" },
          { href: "/catat?dir=OUT", icon: "📤", label: "Keluar" },
          { href: "/kas?tab=BIAYA", icon: "🧰", label: "Biaya" },
          { href: "/tanya", icon: "💬", label: "Tanya AI" },
        ].map((a) => (
          <Link key={a.href} href={a.href} className="glass flex flex-col items-center gap-1 rounded-2xl py-3 text-xs font-semibold active:scale-95">
            <span className="text-2xl">{a.icon}</span>
            {a.label}
          </Link>
        ))}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted">Aktivitas terakhir</h2>
          <Link href="/catat" className="text-xs font-semibold text-neon">
            Semua →
          </Link>
        </div>
        <div className="space-y-2">
          {data?.recent.map((m) => <MovementRow key={m.id} m={m} onClick={() => setEdit(m)} />)}
          {data && !data.recent.length && <div className="text-sm text-muted">Belum ada transaksi.</div>}
        </div>
      </div>
      <RecordSheet entity="movement" row={edit} fields={movementFields(edit?.direction ?? "IN")} title="Edit barang" onClose={() => setEdit(null)} />
    </div>
  );
}

"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import type { StockRow } from "@/lib/analytics";
import { kg, num, rupiah, tgl } from "@/lib/format";
import { useApp } from "./providers";
import { Badge, Button, Card, Empty, Sheet, Skeleton } from "./ui";

const WarehouseScene = dynamic(() => import("./three/warehouse-scene"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

export function StockView({ stock }: { stock: StockRow[] | undefined }) {
  const { lite } = useApp();
  const [force2D, setForce2D] = useState(false);
  const [sel, setSel] = useState<StockRow | null>(null);
  const use3D = !lite && !force2D;

  if (!stock) return <Skeleton className="h-[360px]" />;
  const visible = stock.filter((s) => s.sacks !== 0 || Math.abs(s.netKg) > 0.5);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wider text-muted">Stok gudang</h2>
        {!lite && (
          <button onClick={() => setForce2D((x) => !x)} className="rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-neon">
            {use3D ? "Tampilan kartu" : "Tampilan 3D"}
          </button>
        )}
      </div>
      {!visible.length ? (
        <Empty icon="📦" title="Belum ada stok">
          Catat barang masuk pertama lewat tombol ✨ atau menu Catat.
        </Empty>
      ) : use3D ? (
        <div className="glass grid-bg relative isolate h-[360px] overflow-hidden rounded-3xl">
          <WarehouseScene stock={visible} selectedKey={sel ? sel.warehouseId + "|" + sel.commodityId : null} onSelect={setSel} />
          <div className="pointer-events-none absolute bottom-2 left-0 right-0 text-center text-[11px] text-muted">
            Geser untuk memutar · cubit untuk zoom · ketuk tumpukan untuk detail
          </div>
        </div>
      ) : (
        <StockCards stock={visible} onSelect={setSel} />
      )}
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel.commodityName}` : ""}>
        {sel && <StockDetail row={sel} />}
      </Sheet>
    </div>
  );
}

function StockCards({ stock, onSelect }: { stock: StockRow[]; onSelect: (r: StockRow) => void }) {
  const max = Math.max(...stock.map((s) => Math.max(0, s.netKg)), 1);
  return (
    <div className="grid grid-cols-2 gap-2">
      {stock.map((s, i) => (
        <motion.button
          key={s.warehouseId + s.commodityId}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.03 }}
          onClick={() => onSelect(s)}
          className="glass flex items-end gap-3 rounded-3xl p-3 text-left active:scale-[0.98]"
        >
          <div className="flex h-20 w-5 items-end overflow-hidden rounded-full bg-white/5">
            <div className="w-full rounded-full" style={{ height: `${Math.max(6, (Math.max(0, s.netKg) / max) * 100)}%`, background: s.color, boxShadow: `0 0 14px ${s.color}` }} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] text-muted">{s.warehouseName}</div>
            <div className="truncate font-bold">{s.commodityName}</div>
            <div className={s.sacks < 0 ? "text-sm font-semibold text-red-300" : "text-sm font-semibold text-neon"}>{num(s.sacks)} krg</div>
            <div className="text-xs text-white/70">{kg(s.netKg)}</div>
          </div>
        </motion.button>
      ))}
    </div>
  );
}

function StockDetail({ row }: { row: StockRow }) {
  const q = `?w=${row.warehouseId}&c=${row.commodityId}`;
  return (
    <div className="space-y-3">
      <div className="text-sm text-muted">🏚️ {row.warehouseName}</div>
      {row.sacks < 0 || row.netKg < 0 ? <Badge tone="danger">⚠️ Stok minus — cek pencatatan</Badge> : null}
      <div className="grid grid-cols-2 gap-2">
        <Card className="p-3">
          <div className="text-xs text-muted">Karung</div>
          <div className="text-2xl font-bold text-neon">{num(row.sacks)}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted">Berat bersih</div>
          <div className="text-2xl font-bold text-gold">{kg(row.netKg)}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted">Rata-rata/karung</div>
          <div className="text-lg font-bold">{row.sacks > 0 ? kg(row.netKg / row.sacks) : "-"}</div>
        </Card>
        <Card className="p-3">
          <div className="text-xs text-muted">Harga beli rata2</div>
          <div className="text-lg font-bold">{row.avgBuyPrice ? rupiah(row.avgBuyPrice) + "/kg" : "-"}</div>
        </Card>
      </div>
      <div className="text-sm text-white/70">
        Total masuk {kg(row.inKg)} · keluar {kg(row.outKg)}
        {row.estValue ? <> · estimasi nilai <b className="text-gold">{rupiah(row.estValue)}</b></> : null}
        <br />
        Pergerakan terakhir: {tgl(row.lastMove)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/catat${q}&dir=IN`}>
          <Button className="w-full" size="lg">📥 Masuk</Button>
        </Link>
        <Link href={`/catat${q}&dir=OUT`}>
          <Button className="w-full" size="lg" variant="gold">📤 Keluar</Button>
        </Link>
      </div>
    </div>
  );
}

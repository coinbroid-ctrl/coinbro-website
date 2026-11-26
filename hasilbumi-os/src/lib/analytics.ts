import "server-only";
import { prisma } from "./db";
import { endOfDay, withDebtStatus } from "./crud";
import { KAS_GUDANG, kg, num, rupiah, tgl, SHIPMENT_STATUS_LABEL } from "./format";

export type StockRow = {
  warehouseId: string;
  warehouseName: string;
  commodityId: string;
  commodityName: string;
  color: string;
  sacks: number;
  netKg: number;
  inKg: number;
  outKg: number;
  avgBuyPrice: number | null;
  estValue: number | null;
  lastMove: string | null;
};

/** Stok otomatis = Σ masuk − Σ keluar per gudang × komoditas (data terhapus diabaikan). */
export async function getStock(opts: { warehouseId?: string | null; until?: Date } = {}): Promise<StockRow[]> {
  const moves = await prisma.stockMovement.findMany({
    where: {
      deletedAt: null,
      ...(opts.warehouseId ? { warehouseId: opts.warehouseId } : {}),
      ...(opts.until ? { date: { lte: opts.until } } : {}),
    },
    include: { warehouse: true, commodity: true },
  });
  const map = new Map<string, StockRow & { priceKg: number; priceVal: number }>();
  for (const m of moves) {
    if (m.warehouse.deletedAt || m.commodity.deletedAt) continue;
    const key = m.warehouseId + "|" + m.commodityId;
    let r = map.get(key);
    if (!r) {
      r = {
        warehouseId: m.warehouseId,
        warehouseName: m.warehouse.name,
        commodityId: m.commodityId,
        commodityName: m.commodity.name,
        color: m.commodity.color,
        sacks: 0,
        netKg: 0,
        inKg: 0,
        outKg: 0,
        avgBuyPrice: null,
        estValue: null,
        lastMove: null,
        priceKg: 0,
        priceVal: 0,
      };
      map.set(key, r);
    }
    const sign = m.direction === "IN" ? 1 : -1;
    r.sacks += sign * m.sacks;
    r.netKg += sign * m.netKg;
    if (m.direction === "IN") {
      r.inKg += m.netKg;
      if (m.pricePerKg) {
        r.priceKg += m.netKg;
        r.priceVal += m.netKg * m.pricePerKg;
      }
    } else r.outKg += m.netKg;
    const d = m.date.toISOString();
    if (!r.lastMove || d > r.lastMove) r.lastMove = d;
  }
  return [...map.values()]
    .map(({ priceKg, priceVal, ...r }) => {
      const avg = priceKg > 0 ? priceVal / priceKg : null;
      return { ...r, avgBuyPrice: avg, estValue: avg ? avg * Math.max(0, r.netKg) : null };
    })
    .sort((a, b) => a.warehouseName.localeCompare(b.warehouseName) || b.netKg - a.netKg);
}

/** Saldo kas gudang s/d tanggal tertentu. Biaya yang dibayar pihak lain (Bos, Cici) tidak mengurangi kas. */
export async function getCashBalance(opts: { warehouseId?: string | null; until?: Date } = {}) {
  const rows = await prisma.cashEntry.findMany({
    where: {
      deletedAt: null,
      ...(opts.warehouseId ? { warehouseId: opts.warehouseId } : {}),
      ...(opts.until ? { date: { lte: opts.until } } : {}),
    },
    select: { kind: true, amount: true, paidBy: true },
  });
  let masuk = 0,
    keluar = 0;
  for (const r of rows) {
    if (r.kind === "PEMASUKAN") masuk += r.amount;
    else if (r.paidBy === KAS_GUDANG) keluar += r.amount;
  }
  return { masuk, keluar, saldo: masuk - keluar };
}

export async function getOpenDebts(warehouseId?: string | null) {
  const debts = await prisma.debt.findMany({
    where: { deletedAt: null, ...(warehouseId ? { warehouseId } : {}) },
    include: { contact: true, payments: { where: { deletedAt: null } } },
    orderBy: { date: "asc" },
  });
  const all = debts.map(withDebtStatus);
  const open = all.filter((d) => d.status !== "LUNAS");
  const sum = (k: string) => open.filter((d) => d.kind === k).reduce((s, d) => s + d.remaining, 0);
  return { open, utang: sum("UTANG"), piutang: sum("PIUTANG") };
}

export type Anomaly = { level: "tinggi" | "sedang" | "info"; title: string; detail: string };

export async function detectAnomalies(opts: { from: Date; to: Date; warehouseId?: string | null }): Promise<Anomaly[]> {
  const out: Anomaly[] = [];
  const stock = await getStock({ warehouseId: opts.warehouseId });
  for (const s of stock) {
    if (s.sacks < 0 || s.netKg < -0.5)
      out.push({
        level: "tinggi",
        title: `Stok minus: ${s.commodityName} di ${s.warehouseName}`,
        detail: `${num(s.sacks)} karung / ${kg(s.netKg)}. Kemungkinan ada barang masuk yang belum dicatat atau barang keluar dobel.`,
      });
  }

  const moves = await prisma.stockMovement.findMany({
    where: {
      deletedAt: null,
      date: { gte: opts.from, lte: opts.to },
      ...(opts.warehouseId ? { warehouseId: opts.warehouseId } : {}),
    },
    include: { commodity: true, warehouse: true, contact: true },
  });
  // pembanding 90 hari terakhir untuk kg/karung & harga
  const hist = await prisma.stockMovement.findMany({
    where: { deletedAt: null, date: { gte: new Date(opts.to.getTime() - 90 * 864e5), lte: opts.to } },
    select: { commodityId: true, sacks: true, netKg: true, pricePerKg: true, direction: true },
  });
  const median = (a: number[]) => {
    if (a.length < 3) return null;
    const s = [...a].sort((x, y) => x - y);
    return s[Math.floor(s.length / 2)];
  };
  const kgPerSack = new Map<string, number | null>();
  const priceMed = new Map<string, number | null>();
  for (const cid of new Set(hist.map((h) => h.commodityId))) {
    kgPerSack.set(cid, median(hist.filter((h) => h.commodityId === cid && h.sacks > 0).map((h) => h.netKg / h.sacks)));
    priceMed.set(
      cid,
      median(hist.filter((h) => h.commodityId === cid && h.direction === "IN" && h.pricePerKg).map((h) => h.pricePerKg!)),
    );
  }

  for (const m of moves) {
    const who = `${m.direction === "IN" ? "Masuk" : "Keluar"} ${m.commodity.name} ${tgl(m.date)}${m.contact ? " · " + m.contact.name : ""}`;
    if (m.netKg > m.grossKg + 0.01)
      out.push({ level: "tinggi", title: "Berat bersih > berat kotor", detail: `${who}: kotor ${kg(m.grossKg)}, bersih ${kg(m.netKg)}.` });
    else if (m.grossKg > 0 && (m.grossKg - m.netKg) / m.grossKg > 0.1)
      out.push({
        level: "sedang",
        title: "Susut berat besar (>10%)",
        detail: `${who}: kotor ${kg(m.grossKg)} → bersih ${kg(m.netKg)} (susut ${num(((m.grossKg - m.netKg) / m.grossKg) * 100, 1)}%).`,
      });
    const med = kgPerSack.get(m.commodityId);
    if (med && m.sacks > 0) {
      const r = m.netKg / m.sacks;
      if (Math.abs(r - med) / med > 0.35)
        out.push({
          level: "sedang",
          title: "Berat per karung tidak wajar",
          detail: `${who}: ${num(r, 1)} kg/karung, biasanya ±${num(med, 1)} kg/karung.`,
        });
    }
    if (m.moisture !== null && m.moisture > 20)
      out.push({ level: "info", title: "Kadar air tinggi", detail: `${who}: kadar air ${num(m.moisture, 1)}%.` });
    const pm = priceMed.get(m.commodityId);
    if (pm && m.pricePerKg && Math.abs(m.pricePerKg - pm) / pm > 0.25)
      out.push({
        level: "sedang",
        title: "Harga jauh dari biasanya",
        detail: `${who}: ${rupiah(m.pricePerKg)}/kg, rata-rata 90 hari ${rupiah(pm)}/kg.`,
      });
  }

  // biaya melonjak vs periode sebelumnya yang sama panjang
  const len = opts.to.getTime() - opts.from.getTime();
  const prevFrom = new Date(opts.from.getTime() - len - 1);
  const [cur, prev] = await Promise.all(
    [
      [opts.from, opts.to],
      [prevFrom, new Date(opts.from.getTime() - 1)],
    ].map(([a, b]) =>
      prisma.cashEntry.groupBy({
        by: ["category"],
        where: {
          deletedAt: null,
          kind: "BIAYA",
          date: { gte: a, lte: b },
          ...(opts.warehouseId ? { warehouseId: opts.warehouseId } : {}),
        },
        _sum: { amount: true },
      }),
    ),
  );
  for (const c of cur) {
    const now = c._sum.amount ?? 0;
    const before = prev.find((p) => p.category === c.category)?._sum.amount ?? 0;
    if (now > 500_000 && before > 0 && now > before * 2)
      out.push({
        level: "sedang",
        title: `Biaya ${c.category} melonjak`,
        detail: `${rupiah(now)} vs ${rupiah(before)} periode sebelumnya (${num(now / before, 1)}×).`,
      });
  }
  const { saldo } = await getCashBalance({ warehouseId: opts.warehouseId, until: opts.to });
  if (saldo < 0) out.push({ level: "tinggi", title: "Saldo kas minus", detail: `Saldo kas gudang ${rupiah(saldo)}.` });
  return out;
}

export type Period = "harian" | "mingguan" | "bulanan" | "custom";

export function periodRange(p: Period, ref = new Date(), custom?: { from: string; to: string }) {
  const day = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const r = day(ref);
  if (p === "custom" && custom) return { from: new Date(custom.from), to: endOfDay(new Date(custom.to)) };
  if (p === "harian") return { from: r, to: endOfDay(r) };
  if (p === "mingguan") {
    const dow = (r.getUTCDay() + 6) % 7; // Senin = 0
    const from = new Date(r.getTime() - dow * 864e5);
    return { from, to: endOfDay(new Date(from.getTime() + 6 * 864e5)) };
  }
  const from = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth(), 1));
  const to = endOfDay(new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)));
  return { from, to };
}

export async function buildRecap(opts: { from: Date; to: Date; warehouseId?: string | null }) {
  const w = opts.warehouseId ? { warehouseId: opts.warehouseId } : {};
  const range = { gte: opts.from, lte: opts.to };
  const [warehouse, moves, cash, shipments, stock, balance, debts, anomalies] = await Promise.all([
    opts.warehouseId ? prisma.warehouse.findUnique({ where: { id: opts.warehouseId } }) : null,
    prisma.stockMovement.findMany({
      where: { deletedAt: null, date: range, ...w },
      include: { commodity: true, contact: true, warehouse: true },
      orderBy: { date: "asc" },
    }),
    prisma.cashEntry.findMany({ where: { deletedAt: null, date: range, ...w }, orderBy: { date: "asc" } }),
    prisma.shipment.findMany({
      where: { deletedAt: null, date: range, ...w },
      include: { commodity: true, driver: true, warehouse: true },
    }),
    getStock({ warehouseId: opts.warehouseId, until: opts.to }),
    getCashBalance({ warehouseId: opts.warehouseId, until: opts.to }),
    getOpenDebts(opts.warehouseId),
    detectAnomalies(opts),
  ]);

  type Agg = { commodity: string; count: number; sacks: number; netKg: number; value: number };
  const agg = (dir: string) => {
    const m = new Map<string, Agg>();
    for (const x of moves.filter((x) => x.direction === dir)) {
      const a = m.get(x.commodity.name) ?? { commodity: x.commodity.name, count: 0, sacks: 0, netKg: 0, value: 0 };
      a.count++;
      a.sacks += x.sacks;
      a.netKg += x.netKg;
      a.value += (x.pricePerKg ?? 0) * x.netKg;
      m.set(x.commodity.name, a);
    }
    return [...m.values()];
  };
  const sumBy = <T,>(rows: T[], key: (r: T) => string, val: (r: T) => number) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + val(r));
    return [...m.entries()].map(([k, v]) => ({ key: k, total: v })).sort((a, b) => b.total - a.total);
  };
  const biaya = cash.filter((c) => c.kind === "BIAYA");
  return {
    from: opts.from.toISOString(),
    to: opts.to.toISOString(),
    warehouseName: warehouse?.name ?? "Semua Gudang",
    masuk: agg("IN"),
    keluar: agg("OUT"),
    stock,
    kas: {
      pemasukan: cash.filter((c) => c.kind === "PEMASUKAN").reduce((s, c) => s + c.amount, 0),
      pengeluaran: cash.filter((c) => c.kind === "PENGELUARAN").reduce((s, c) => s + c.amount, 0),
      biaya: biaya.reduce((s, c) => s + c.amount, 0),
      biayaPerKategori: sumBy(biaya, (c) => c.category, (c) => c.amount),
      biayaPerPembayar: sumBy(biaya, (c) => c.paidBy, (c) => c.amount),
      saldoAkhir: balance.saldo,
    },
    utang: { total: debts.utang, items: debts.open.filter((d) => d.kind === "UTANG") },
    piutang: { total: debts.piutang, items: debts.open.filter((d) => d.kind === "PIUTANG") },
    pengiriman: shipments.map((s) => ({
      date: s.date.toISOString(),
      destination: s.destination,
      vehicle: s.vehicle,
      plate: s.plate,
      driver: s.driver?.name ?? null,
      commodity: s.commodity?.name ?? null,
      weightKg: s.weightKg,
      sacks: s.sacks,
      status: s.status,
    })),
    detail: moves.map((m) => ({
      date: m.date.toISOString(),
      arah: m.direction === "IN" ? "Masuk" : "Keluar",
      gudang: m.warehouse.name,
      komoditas: m.commodity.name,
      karung: m.sacks,
      kotor: m.grossKg,
      bersih: m.netKg,
      kadarAir: m.moisture,
      grade: m.grade,
      kontak: m.contact?.name ?? "",
      harga: m.pricePerKg,
      catatan: m.notes ?? "",
    })),
    kasDetail: cash.map((c) => ({
      date: c.date.toISOString(),
      jenis: c.kind,
      kategori: c.category,
      nominal: c.amount,
      dibayarOleh: c.paidBy,
      keterangan: c.description ?? "",
    })),
    anomalies,
  };
}

export type Recap = Awaited<ReturnType<typeof buildRecap>>;

export function recapToWhatsApp(r: Recap, label: string, aiSummary?: string) {
  const L: string[] = [];
  const range = tgl(r.from) === tgl(r.to) ? tgl(r.from) : `${tgl(r.from)} – ${tgl(r.to)}`;
  L.push(`*REKAP ${label.toUpperCase()} — HasilBumi OS*`);
  L.push(`📍 ${r.warehouseName}`);
  L.push(`🗓️ ${range}`);
  L.push("");
  if (aiSummary) {
    L.push("*Ringkasan:*", aiSummary.trim(), "");
  }
  L.push("*📥 BARANG MASUK*");
  if (!r.masuk.length) L.push("- (tidak ada)");
  for (const m of r.masuk)
    L.push(`- ${m.commodity}: ${num(m.sacks)} krg · ${kg(m.netKg)}${m.value ? ` · ${rupiah(m.value)}` : ""}`);
  L.push("", "*📤 BARANG KELUAR*");
  if (!r.keluar.length) L.push("- (tidak ada)");
  for (const m of r.keluar)
    L.push(`- ${m.commodity}: ${num(m.sacks)} krg · ${kg(m.netKg)}${m.value ? ` · ${rupiah(m.value)}` : ""}`);
  L.push("", "*📦 STOK AKHIR*");
  if (!r.stock.length) L.push("- (kosong)");
  let lastW = "";
  for (const s of r.stock) {
    if (s.warehouseName !== lastW && !r.warehouseName.startsWith(s.warehouseName)) {
      L.push(`_${s.warehouseName}_`);
      lastW = s.warehouseName;
    }
    L.push(`- ${s.commodityName}: ${num(s.sacks)} krg · ${kg(s.netKg)}`);
  }
  L.push("", "*💰 KAS*");
  L.push(`- Pemasukan: ${rupiah(r.kas.pemasukan)}`);
  L.push(`- Pengeluaran: ${rupiah(r.kas.pengeluaran)}`);
  L.push(`- Biaya operasional: ${rupiah(r.kas.biaya)}`);
  for (const b of r.kas.biayaPerKategori) L.push(`   • ${b.key}: ${rupiah(b.total)}`);
  if (r.kas.biayaPerPembayar.some((p) => p.key !== KAS_GUDANG)) {
    L.push(`- Biaya dibayar oleh:`);
    for (const p of r.kas.biayaPerPembayar) L.push(`   • ${p.key}: ${rupiah(p.total)}`);
  }
  L.push(`- *Saldo kas gudang: ${rupiah(r.kas.saldoAkhir)}*`);
  L.push("", "*🧾 UTANG & PIUTANG (belum lunas)*");
  L.push(`- Utang ke pengepul: ${rupiah(r.utang.total)}`);
  for (const d of r.utang.items.slice(0, 8)) L.push(`   • ${d.contact.name}: ${rupiah(d.remaining)}`);
  L.push(`- Piutang pembeli: ${rupiah(r.piutang.total)}`);
  for (const d of r.piutang.items.slice(0, 8)) L.push(`   • ${d.contact.name}: ${rupiah(d.remaining)}`);
  if (r.pengiriman.length) {
    L.push("", "*🚚 PENGIRIMAN*");
    for (const s of r.pengiriman)
      L.push(
        `- ${tgl(s.date)} ${s.vehicle}${s.plate ? " " + s.plate : ""} → ${s.destination}: ${kg(s.weightKg)} (${SHIPMENT_STATUS_LABEL[s.status] ?? s.status})`,
      );
  }
  const high = r.anomalies.filter((a) => a.level !== "info");
  if (high.length) {
    L.push("", "*⚠️ PERLU DICEK*");
    for (const a of high.slice(0, 6)) L.push(`- ${a.title}: ${a.detail}`);
  }
  L.push("", "_Dikirim dari HasilBumi OS_");
  return L.join("\n");
}

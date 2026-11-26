import "server-only";
import { prisma } from "./db";
import { create } from "./crud";
import { isoDay, KAS_GUDANG } from "./format";
import type { AIDraft } from "./ai";
import type { Prisma } from "@prisma/client";

export type DraftMovement = {
  date: string;
  direction: "IN" | "OUT";
  warehouseId: string | null;
  warehouseName: string | null;
  commodityId: string | null;
  commodityName: string;
  sacks: number;
  grossKg: number;
  netKg: number | null;
  moisture: number | null;
  grade: string | null;
  contactId: string | null;
  contactName: string | null;
  contactType: string;
  pricePerKg: number | null;
  notes: string | null;
  photoUrl: string | null;
};
export type DraftCash = {
  date: string;
  kind: "PEMASUKAN" | "PENGELUARAN" | "BIAYA";
  category: string;
  amount: number;
  paidBy: string;
  description: string | null;
  contactId: string | null;
  contactName: string | null;
  warehouseId: string | null;
  movementIndex: number | null;
};
export type DraftDebt = {
  date: string;
  kind: "UTANG" | "PIUTANG";
  contactId: string | null;
  contactName: string;
  amount: number;
  description: string | null;
  dueDate: string | null;
  warehouseId: string | null;
};
export type ResolvedDraft = {
  ringkasan: string;
  peringatan: string[];
  movements: DraftMovement[];
  cash: DraftCash[];
  debts: DraftDebt[];
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(gudang|pak|bpk|bapak|bu|ibu|ko|koh|ci|cici|mas|mbak|cv|ud|pt|tn)\b/g, " ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const ALIAS: Record<string, string> = { sulteng: "sulawesi tengah", sulsel: "sulawesi selatan", sultra: "sulawesi tenggara", glondong: "gelondong" };
const expand = (s: string) => s.split(" ").map((w) => ALIAS[w] ?? w).join(" ");

export function bestMatch<T extends { id: string; name: string }>(name: string | null | undefined, rows: T[]): T | null {
  if (!name) return null;
  const q = expand(norm(name));
  if (!q) return null;
  let best: T | null = null,
    score = 0;
  for (const r of rows) {
    const t = expand(norm(r.name));
    let s = 0;
    if (t === q) s = 100;
    else if (t.includes(q) || q.includes(t)) s = 70;
    else {
      const qa = q.split(" "),
        ta = new Set(t.split(" "));
      const hit = qa.filter((w) => w.length > 2 && ta.has(w)).length;
      if (hit) s = 40 + (hit / qa.length) * 20;
    }
    if (s > score) {
      score = s;
      best = r;
    }
  }
  return score >= 50 ? best : null;
}

export async function resolveDraft(d: AIDraft, defaultWarehouseId: string | null, photoUrl?: string | null): Promise<ResolvedDraft> {
  const [ws, cs, ks] = await Promise.all([
    prisma.warehouse.findMany({ where: { deletedAt: null } }),
    prisma.commodity.findMany({ where: { deletedAt: null } }),
    prisma.contact.findMany({ where: { deletedAt: null } }),
  ]);
  const today = isoDay();
  const defW = ws.find((w) => w.id === defaultWarehouseId) ?? (ws.length === 1 ? ws[0] : null);
  const pickW = (name: string | null) => bestMatch(name, ws) ?? defW;
  const contact = (name: string | null) => bestMatch(name, ks);

  const movements: DraftMovement[] = d.barang.map((b) => {
    const w = pickW(b.gudang);
    const c = bestMatch(b.komoditas, cs);
    const k = contact(b.kontak);
    return {
      date: b.tanggal || today,
      direction: b.arah,
      warehouseId: w?.id ?? null,
      warehouseName: w?.name ?? b.gudang,
      commodityId: c?.id ?? null,
      commodityName: c?.name ?? b.komoditas,
      sacks: Math.round(b.karung ?? 0),
      grossKg: b.beratKotorKg ?? b.beratBersihKg ?? 0,
      netKg: b.beratBersihKg,
      moisture: b.kadarAirPersen,
      grade: b.grade,
      contactId: k?.id ?? null,
      contactName: k?.name ?? b.kontak,
      contactType: k?.type ?? b.jenisKontak ?? (b.arah === "IN" ? "PENGEPUL" : "PEMBELI"),
      pricePerKg: b.hargaPerKg,
      notes: b.catatan,
      photoUrl: photoUrl ?? null,
    };
  });
  const cash: DraftCash[] = d.kas.map((c) => {
    const k = contact(c.kontak);
    const linked = c.terkaitBarangKe !== null && movements[c.terkaitBarangKe] ? c.terkaitBarangKe : null;
    return {
      date: c.tanggal || (linked !== null ? movements[linked].date : today),
      kind: c.jenis,
      category: c.kategori,
      amount: c.nominal,
      paidBy: c.dibayarOleh?.trim() || KAS_GUDANG,
      description: c.keterangan,
      contactId: k?.id ?? (linked !== null ? movements[linked].contactId : null),
      contactName: k?.name ?? c.kontak ?? (linked !== null ? movements[linked].contactName : null),
      warehouseId: linked !== null ? movements[linked].warehouseId : (defW?.id ?? null),
      movementIndex: linked,
    };
  });
  const debts: DraftDebt[] = d.utangPiutang.map((u) => {
    const k = contact(u.kontak);
    return {
      date: movements[0]?.date ?? today,
      kind: u.jenis,
      contactId: k?.id ?? null,
      contactName: k?.name ?? u.kontak,
      amount: u.nominal,
      description: u.keterangan,
      dueDate: u.jatuhTempo,
      warehouseId: movements[0]?.warehouseId ?? defW?.id ?? null,
    };
  });
  return { ringkasan: d.ringkasan, peringatan: d.peringatan, movements, cash, debts };
}

/** Simpan draf yang sudah dikonfirmasi. Kontak/komoditas/gudang baru dibuat otomatis. Semua dalam 1 transaksi. */
export async function commitDraft(d: ResolvedDraft) {
  return prisma.$transaction(async (tx) => {
    const ensure = async (
      e: "contact" | "commodity" | "warehouse",
      id: string | null,
      name: string | null,
      extra: Record<string, unknown> = {},
    ): Promise<string | null> => {
      if (id) return id;
      if (!name?.trim()) return null;
      const rows = await (tx[e] as unknown as { findMany: (a: unknown) => Promise<{ id: string; name: string }[]> }).findMany({
        where: { deletedAt: null },
      });
      const m = bestMatch(name, rows);
      if (m) return m.id;
      const row = await create(e, { name: name.trim(), ...extra }, "ai", tx as Prisma.TransactionClient);
      return row.id;
    };
    const created: { movements: string[]; cash: string[]; debts: string[] } = { movements: [], cash: [], debts: [] };
    for (const m of d.movements) {
      const warehouseId = await ensure("warehouse", m.warehouseId, m.warehouseName);
      if (!warehouseId) throw new Error("Gudang belum dipilih untuk barang " + m.commodityName);
      const commodityId = await ensure("commodity", m.commodityId, m.commodityName);
      const contactId = await ensure("contact", m.contactId, m.contactName, { type: m.contactType || "PENGEPUL" });
      const row = await create("movement", { ...m, warehouseId, commodityId, contactId }, "ai", tx);
      created.movements.push(row.id);
    }
    for (const c of d.cash) {
      const contactId = await ensure("contact", c.contactId, c.contactName, { type: "PENGEPUL" });
      const refId = c.movementIndex !== null ? (created.movements[c.movementIndex] ?? null) : null;
      const row = await create("cash", { ...c, contactId, refId }, "ai", tx);
      created.cash.push(row.id);
    }
    for (const u of d.debts) {
      const contactId = await ensure("contact", u.contactId, u.contactName, { type: u.kind === "UTANG" ? "PENGEPUL" : "PEMBELI" });
      const row = await create("debt", { ...u, contactId }, "ai", tx);
      created.debts.push(row.id);
    }
    return created;
  });
}

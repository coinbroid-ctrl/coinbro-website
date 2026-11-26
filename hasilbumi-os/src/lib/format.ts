// Utilitas format — dipakai di klien & server.

export const rupiah = (n: number | null | undefined, opts: { short?: boolean } = {}) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "-";
  if (opts.short) {
    const a = Math.abs(n);
    const s = n < 0 ? "-" : "";
    if (a >= 1e9) return `${s}Rp${trim(a / 1e9)} M`;
    if (a >= 1e6) return `${s}Rp${trim(a / 1e6)} jt`;
    if (a >= 1e3) return `${s}Rp${trim(a / 1e3)} rb`;
  }
  return "Rp" + Math.round(n).toLocaleString("id-ID");
};
const trim = (x: number) => x.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export const kg = (n: number | null | undefined) =>
  n === null || n === undefined ? "-" : `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })} kg`;

export const num = (n: number | null | undefined, d = 0) =>
  n === null || n === undefined ? "-" : n.toLocaleString("id-ID", { maximumFractionDigits: d });

export const tgl = (d: string | Date | null | undefined, withTime = false) => {
  if (!d) return "-";
  const x = typeof d === "string" ? new Date(d) : d;
  return x.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
};

/** yyyy-mm-dd (zona lokal) untuk <input type="date"> */
export const isoDay = (d: Date = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

/**
 * Parsing angka gaya Indonesia: "1.150" -> 1150, "1,5" -> 1.5, "5jt" -> 5000000,
 * "2,5 juta" -> 2500000, "300rb" -> 300000, "1.2M"/"1,2 miliar" -> 1.2e9.
 */
export function parseNum(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) ? input : null;
  let s = input.toString().trim().toLowerCase().replace(/rp\.?/g, "").replace(/\s+/g, "");
  if (!s) return null;
  let mult = 1;
  const m = s.match(/(miliar|milyar|m|juta|jt|ribu|rb|k)$/);
  if (m) {
    mult = { miliar: 1e9, milyar: 1e9, m: 1e9, juta: 1e6, jt: 1e6, ribu: 1e3, rb: 1e3, k: 1e3 }[m[1]]!;
    s = s.slice(0, -m[1].length);
  }
  // titik = pemisah ribuan, koma = desimal (gaya ID)
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d+,\d+$/.test(s)) s = s.replace(",", ".");
  else if (/^\d+\.\d+$/.test(s) && mult === 1 && s.split(".")[1].length === 3) s = s.replace(".", "");
  const v = Number(s);
  return Number.isFinite(v) ? v * mult : null;
}

export const DIRECTION_LABEL: Record<string, string> = { IN: "Masuk", OUT: "Keluar" };
export const CASH_KIND_LABEL: Record<string, string> = {
  PEMASUKAN: "Pemasukan",
  PENGELUARAN: "Pengeluaran",
  BIAYA: "Biaya Operasional",
};
export const CONTACT_TYPES = ["PENGEPUL", "SUPPLIER", "PEMBELI", "SOPIR", "BURUH", "LAINNYA"] as const;
export const CONTACT_TYPE_LABEL: Record<string, string> = {
  PENGEPUL: "Pengepul",
  SUPPLIER: "Supplier",
  PEMBELI: "Pembeli",
  SOPIR: "Sopir",
  BURUH: "Buruh",
  LAINNYA: "Lainnya",
};
export const SHIPMENT_STATUS = ["DISIAPKAN", "DIMUAT", "DIJALAN", "SAMPAI", "BATAL"] as const;
export const SHIPMENT_STATUS_LABEL: Record<string, string> = {
  DISIAPKAN: "Disiapkan",
  DIMUAT: "Dimuat",
  DIJALAN: "Dalam Perjalanan",
  SAMPAI: "Sampai",
  BATAL: "Batal",
};
export const EXPENSE_CATEGORIES = [
  "Upah Buruh",
  "Transport",
  "Perlengkapan",
  "Sewa",
  "Listrik",
  "Makan",
  "Karung",
  "Bongkar Muat",
  "Lain-lain",
];
export const INCOME_CATEGORIES = ["Penjualan", "Setoran Bos", "Pelunasan Piutang", "Lain-lain"];
export const OUTCOME_CATEGORIES = ["Pembelian Barang", "Bayar Utang", "Kasbon", "Setor ke Bos", "Lain-lain"];
export const KAS_GUDANG = "Kas Gudang";

export const waLink = (phone: string | null | undefined, text: string) => {
  let p = (phone || "").replace(/[^\d]/g, "");
  if (p.startsWith("0")) p = "62" + p.slice(1);
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
};

/** Rentang tanggal (yyyy-mm-dd) untuk filter di klien. */
export function clientRange(p: "hari" | "minggu" | "bulan" | "semua"): { from?: string; to?: string } {
  const now = new Date();
  if (p === "semua") return {};
  if (p === "hari") return { from: isoDay(now), to: isoDay(now) };
  if (p === "minggu") {
    const d = new Date(now);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const e = new Date(d);
    e.setDate(e.getDate() + 6);
    return { from: isoDay(d), to: isoDay(e) };
  }
  return { from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)), to: isoDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
}

export const ENTITY_LABEL: Record<string, string> = {
  warehouse: "Gudang",
  commodity: "Komoditas",
  contact: "Kontak",
  movement: "Barang Masuk/Keluar",
  cash: "Kas/Biaya",
  debt: "Utang/Piutang",
  payment: "Cicilan",
  shipment: "Pengiriman",
};

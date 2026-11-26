import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "./db";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, OUTCOME_CATEGORIES, isoDay } from "./format";
import type { Recap } from "./analytics";
import { getCashBalance, getOpenDebts, getStock } from "./analytics";

// API key HANYA dibaca di server dari .env (ANTHROPIC_API_KEY). Tidak pernah dikirim ke browser.
const MODEL = process.env.AI_MODEL || "claude-sonnet-5-5";
let _client: Anthropic | null = null;
const client = () => (_client ??= new Anthropic());

export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);

export class AIError extends Error {}

type Img = { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp" };

async function call(opts: {
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[] | string;
  history?: Anthropic.Beta.BetaMessageParam[];
  schema?: Record<string, unknown>;
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
}) {
  if (!aiEnabled()) throw new AIError("AI belum aktif: isi ANTHROPIC_API_KEY di file .env server.");
  try {
    const res = await client().beta.messages.create({
      model: MODEL,
      max_tokens: opts.maxTokens ?? 8000,
      // Bila model menolak (refusal), API otomatis mencoba model cadangan.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: opts.system,
      messages: [...(opts.history ?? []), { role: "user", content: opts.content }],
      output_config: {
        effort: opts.effort ?? "low",
        ...(opts.schema ? { format: { type: "json_schema", schema: opts.schema } } : {}),
      },
    });
    if (res.stop_reason === "refusal") throw new AIError("AI menolak memproses permintaan ini. Coba ubah kalimatnya.");
    if (res.stop_reason === "max_tokens") throw new AIError("Jawaban AI terpotong. Coba perpendek permintaan.");
    const text = res.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
    return text;
  } catch (e) {
    if (e instanceof AIError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AIError("API key Claude tidak valid. Cek ANTHROPIC_API_KEY.");
    if (e instanceof Anthropic.RateLimitError) throw new AIError("AI sedang sibuk (batas pemakaian). Coba lagi sebentar.");
    if (e instanceof Anthropic.BadRequestError) throw new AIError("Permintaan ke AI ditolak: " + e.message);
    if (e instanceof Anthropic.APIConnectionError) throw new AIError("Server tidak bisa terhubung ke AI. Cek internet server.");
    if (e instanceof Anthropic.APIError) throw new AIError(`Kesalahan AI (${e.status}). Coba lagi.`);
    throw e;
  }
}

/* ------------------------------------------------------------------ */
/* 1. Catat pakai bahasa sehari-hari / scan nota → draf transaksi      */
/* ------------------------------------------------------------------ */

const n = (s: Record<string, unknown>) => ({ anyOf: [s, { type: "null" }] });
const S = { type: "string" };
const N = { type: "number" };
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const DRAFT_SCHEMA = obj({
  ringkasan: S,
  peringatan: { type: "array", items: S },
  barang: {
    type: "array",
    items: obj({
      arah: { type: "string", enum: ["IN", "OUT"] },
      tanggal: n(S),
      gudang: n(S),
      komoditas: S,
      karung: n(N),
      beratKotorKg: n(N),
      beratBersihKg: n(N),
      kadarAirPersen: n(N),
      grade: n(S),
      kontak: n(S),
      jenisKontak: n({ type: "string", enum: ["PENGEPUL", "SUPPLIER", "PEMBELI", "SOPIR", "BURUH", "LAINNYA"] }),
      hargaPerKg: n(N),
      catatan: n(S),
    }),
  },
  kas: {
    type: "array",
    items: obj({
      jenis: { type: "string", enum: ["PEMASUKAN", "PENGELUARAN", "BIAYA"] },
      kategori: S,
      nominal: N,
      dibayarOleh: n(S),
      keterangan: n(S),
      kontak: n(S),
      tanggal: n(S),
      terkaitBarangKe: n({ type: "integer" }),
    }),
  },
  utangPiutang: {
    type: "array",
    items: obj({
      jenis: { type: "string", enum: ["UTANG", "PIUTANG"] },
      kontak: S,
      nominal: N,
      keterangan: n(S),
      jatuhTempo: n(S),
    }),
  },
});

export type AIDraft = {
  ringkasan: string;
  peringatan: string[];
  barang: {
    arah: "IN" | "OUT";
    tanggal: string | null;
    gudang: string | null;
    komoditas: string;
    karung: number | null;
    beratKotorKg: number | null;
    beratBersihKg: number | null;
    kadarAirPersen: number | null;
    grade: string | null;
    kontak: string | null;
    jenisKontak: string | null;
    hargaPerKg: number | null;
    catatan: string | null;
  }[];
  kas: {
    jenis: "PEMASUKAN" | "PENGELUARAN" | "BIAYA";
    kategori: string;
    nominal: number;
    dibayarOleh: string | null;
    keterangan: string | null;
    kontak: string | null;
    tanggal: string | null;
    terkaitBarangKe: number | null;
  }[];
  utangPiutang: {
    jenis: "UTANG" | "PIUTANG";
    kontak: string;
    nominal: number;
    keterangan: string | null;
    jatuhTempo: string | null;
  }[];
};

async function masterContext() {
  const [w, c, k] = await Promise.all([
    prisma.warehouse.findMany({ where: { deletedAt: null }, select: { name: true } }),
    prisma.commodity.findMany({ where: { deletedAt: null }, select: { name: true } }),
    prisma.contact.findMany({ where: { deletedAt: null }, select: { name: true, type: true }, take: 300 }),
  ]);
  return [
    `Gudang terdaftar: ${w.map((x) => x.name).join("; ") || "-"}`,
    `Komoditas terdaftar: ${c.map((x) => x.name).join("; ") || "-"}`,
    `Kontak terdaftar: ${k.map((x) => `${x.name} (${x.type})`).join("; ") || "-"}`,
    `Kategori biaya: ${EXPENSE_CATEGORIES.join(", ")}`,
    `Kategori pemasukan: ${INCOME_CATEGORIES.join(", ")}`,
    `Kategori pengeluaran: ${OUTCOME_CATEGORIES.join(", ")}`,
  ].join("\n");
}

const DRAFT_SYSTEM = `Kamu asisten pencatatan gudang hasil bumi (cengkeh, mente gelondong, mente kupas, dll.) di Indonesia.
Tugasmu: ubah kalimat sehari-hari ATAU foto nota/timbangan menjadi draf transaksi terstruktur. Kepala gudang akan mengecek dan mengonfirmasi sebelum disimpan, jadi jangan mengarang.

Aturan:
- Angka gaya Indonesia: titik = ribuan, koma = desimal. "1.150 kg" = 1150. "5 juta"/"5jt" = 5000000. "300rb" = 300000. "18,5 rb/kg" = 18500.
- "masuk/terima/beli/bongkar" = barang masuk (IN). "keluar/kirim/jual/muat" = barang keluar (OUT).
- Bila berat bersih tidak disebut, isi beratBersihKg = null (sistem memakai berat kotor).
- Cocokkan nama gudang, komoditas, kontak dengan daftar terdaftar bila mirip (mis. "sulteng" = "Gudang Sulawesi Tengah", "mente glondong" = "Mente Gelondong"). Bila tidak ada yang cocok, tulis nama apa adanya (akan dibuat baru).
- Pembayaran ke pengepul saat beli barang ("bayar 5 juta dulu", "DP 2 jt") = kas PENGELUARAN kategori "Pembelian Barang", kontak = pengepul itu, terkaitBarangKe = indeks (mulai 0) baris barang terkait.
- Bila harga per kg diketahui dan pembayaran lebih kecil dari total (berat bersih × harga), buat UTANG sebesar sisanya ke pengepul itu. Bila harga belum diketahui, JANGAN buat utang; tambahkan peringatan "Harga belum diisi — sisa utang belum bisa dihitung".
- Penjualan ke pembeli yang belum dibayar penuh = PIUTANG sisa. Uang diterima dari pembeli = kas PEMASUKAN kategori "Penjualan".
- Biaya operasional (upah buruh, transport, makan, karung, sewa, listrik, dll.) = kas BIAYA. "dibayar bos/Cici/..." → dibayarOleh = nama itu; bila tidak disebut → null (artinya Kas Gudang).
- tanggal format YYYY-MM-DD; "kemarin" dihitung dari tanggal hari ini; bila tidak disebut → null.
- Untuk foto nota/timbangan: baca semua angka (karung, bruto, tara/potongan, netto, harga, total, nama) dengan teliti. Bila tulisan tidak terbaca, beri peringatan.
- Tulis "ringkasan" 1–2 kalimat bahasa Indonesia tentang apa yang kamu pahami. Masukkan hal yang ragu/aneh (berat per karung tidak wajar, angka tidak cocok, total tidak sama) ke "peringatan".
- Bila tidak ada transaksi yang bisa dicatat, kembalikan array kosong dan jelaskan di ringkasan.`;

export async function draftFromInput(input: { text?: string; image?: Img; warehouseHint?: string | null }) {
  const ctx = await masterContext();
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (input.image)
    content.push({ type: "image", source: { type: "base64", media_type: input.image.mediaType, data: input.image.data } });
  content.push({
    type: "text",
    text: [
      `Tanggal hari ini: ${isoDay()}`,
      input.warehouseHint ? `Gudang yang sedang dipilih (pakai bila tidak disebut): ${input.warehouseHint}` : "",
      ctx,
      "",
      input.image
        ? `Baca foto nota/timbangan ini dan buat drafnya.${input.text ? ` Keterangan tambahan: ${input.text}` : ""}`
        : `Kalimat dari kepala gudang:\n"""${input.text}"""`,
    ]
      .filter(Boolean)
      .join("\n"),
  });
  const raw = await call({ system: DRAFT_SYSTEM, content, schema: DRAFT_SCHEMA, effort: input.image ? "medium" : "low" });
  try {
    return JSON.parse(raw) as AIDraft;
  } catch {
    throw new AIError("AI mengembalikan format yang tidak terbaca. Coba lagi.");
  }
}

/* ------------------------------------------------------------------ */
/* 2. Tanya jawab data                                                 */
/* ------------------------------------------------------------------ */

export async function dataSnapshot(warehouseId?: string | null) {
  const since = new Date(Date.now() - 45 * 864e5);
  const w = warehouseId ? { warehouseId } : {};
  const [stock, balance, debts, moves, cash, ships, warehouses] = await Promise.all([
    getStock({ warehouseId }),
    getCashBalance({ warehouseId }),
    getOpenDebts(warehouseId),
    prisma.stockMovement.findMany({
      where: { deletedAt: null, date: { gte: since }, ...w },
      include: { warehouse: true, commodity: true, contact: true },
      orderBy: { date: "desc" },
      take: 250,
    }),
    prisma.cashEntry.findMany({
      where: { deletedAt: null, date: { gte: since }, ...w },
      include: { contact: true, warehouse: true },
      orderBy: { date: "desc" },
      take: 300,
    }),
    prisma.shipment.findMany({
      where: { deletedAt: null, date: { gte: since }, ...w },
      include: { driver: true, warehouse: true, commodity: true },
      orderBy: { date: "desc" },
      take: 60,
    }),
    prisma.warehouse.findMany({ where: { deletedAt: null } }),
  ]);
  const d = (x: Date) => isoDay(x);
  return {
    hariIni: isoDay(),
    gudang: warehouses.map((x) => x.name),
    stok: stock.map((s) => ({ gudang: s.warehouseName, komoditas: s.commodityName, karung: s.sacks, kg: Math.round(s.netKg), hargaBeliRata: s.avgBuyPrice ? Math.round(s.avgBuyPrice) : null })),
    kas: balance,
    utangBelumLunas: debts.open.filter((x) => x.kind === "UTANG").map((x) => ({ kontak: x.contact.name, sisa: x.remaining, total: x.amount, sejak: d(x.date), jatuhTempo: x.dueDate ? d(x.dueDate) : null })),
    piutangBelumLunas: debts.open.filter((x) => x.kind === "PIUTANG").map((x) => ({ kontak: x.contact.name, sisa: x.remaining, total: x.amount, sejak: d(x.date), jatuhTempo: x.dueDate ? d(x.dueDate) : null })),
    barang45Hari: moves.map((m) => [d(m.date), m.direction, m.warehouse.name, m.commodity.name, m.sacks + " krg", m.netKg + " kg", m.contact?.name ?? "", m.pricePerKg ?? ""].join(" | ")),
    kas45Hari: cash.map((c) => [d(c.date), c.kind, c.category, c.amount, "dibayar:" + c.paidBy, c.contact?.name ?? "", c.description ?? ""].join(" | ")),
    pengiriman45Hari: ships.map((s) => [d(s.date), s.warehouse.name, s.vehicle, s.plate ?? "", s.driver?.name ?? "", "→" + s.destination, s.weightKg + " kg", s.status].join(" | ")),
  };
}

const ASK_SYSTEM = `Kamu "Asisten HasilBumi", asisten data untuk kepala gudang hasil bumi di Indonesia.
Jawab HANYA berdasarkan DATA JSON yang diberikan. Bila data tidak cukup, katakan terus terang.
Gaya: bahasa Indonesia santai-sopan, singkat, langsung ke angka. Format rupiah "Rp1.250.000", berat "1.150 kg". Pakai poin bila lebih dari 2 item.
Hitung dengan teliti (jumlahkan baris yang relevan). Minggu = Senin–Minggu. Biaya dengan "dibayar:" selain Kas Gudang dibayar pihak lain.`;

export async function askData(question: string, history: { role: "user" | "assistant"; content: string }[], warehouseId?: string | null) {
  const snap = await dataSnapshot(warehouseId);
  return call({
    system: ASK_SYSTEM,
    history: history.slice(-8).map((h) => ({ role: h.role, content: h.content })),
    content: `DATA (per ${snap.hariIni}):\n${JSON.stringify(snap)}\n\nPertanyaan: ${question}`,
    effort: "medium",
  });
}

/* ------------------------------------------------------------------ */
/* 3. Ringkasan rekap untuk bos + kejanggalan                          */
/* ------------------------------------------------------------------ */

export async function summarizeRecap(recap: Recap, label: string) {
  const { detail, kasDetail, ...core } = recap;
  return call({
    system: `Kamu menulis ringkasan rekap gudang hasil bumi untuk dikirim ke bos lewat WhatsApp.
Tulis 3–6 baris pendek bahasa Indonesia, tanpa salam pembuka panjang, tanpa markdown selain *tebal* gaya WhatsApp.
Isi: poin utama (barang masuk/keluar, stok, kas, utang/piutang), lalu bagian "Perlu dicek:" berisi kejanggalan nyata dari data (berat tidak cocok, stok minus, biaya melonjak, utang menumpuk). Jangan mengarang angka.`,
    content: `Rekap ${label}:\n${JSON.stringify({ ...core, detail: detail.slice(0, 150), kasDetail: kasDetail.slice(0, 150) })}`,
    effort: "medium",
    maxTokens: 4000,
  });
}

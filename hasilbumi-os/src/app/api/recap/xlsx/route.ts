import ExcelJS from "exceljs";
import { handle } from "@/lib/api";
import { recapFromQuery } from "@/lib/recap-query";
import { isoDay } from "@/lib/format";

export const runtime = "nodejs";

export const GET = handle(async (req: Request) => {
  const { recap: r, label } = await recapFromQuery(new URL(req.url).searchParams);
  const wb = new ExcelJS.Workbook();
  wb.creator = "HasilBumi OS";
  const head = (ws: ExcelJS.Worksheet) => {
    ws.getRow(1).font = { bold: true, color: { argb: "FF0B1A10" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF9BE15D" } };
    ws.views = [{ state: "frozen", ySplit: 1 }];
  };
  const rp = '"Rp"#,##0';

  const s = wb.addWorksheet("Ringkasan");
  s.columns = [{ width: 34 }, { width: 22 }];
  s.addRows([
    [`Rekap ${label} — ${r.warehouseName}`],
    ["Periode", `${isoDay(new Date(r.from))} s/d ${isoDay(new Date(r.to))}`],
    [],
    ["Pemasukan", r.kas.pemasukan],
    ["Pengeluaran", r.kas.pengeluaran],
    ["Biaya operasional", r.kas.biaya],
    ["Saldo kas gudang", r.kas.saldoAkhir],
    ["Utang ke pengepul (belum lunas)", r.utang.total],
    ["Piutang pembeli (belum lunas)", r.piutang.total],
  ]);
  s.getRow(1).font = { bold: true, size: 14 };
  for (let i = 4; i <= 9; i++) s.getCell(`B${i}`).numFmt = rp;

  const st = wb.addWorksheet("Stok");
  st.columns = [
    { header: "Gudang", key: "warehouseName", width: 26 },
    { header: "Komoditas", key: "commodityName", width: 20 },
    { header: "Karung", key: "sacks", width: 10 },
    { header: "Berat (kg)", key: "netKg", width: 14 },
    { header: "Harga beli rata2/kg", key: "avgBuyPrice", width: 20, style: { numFmt: rp } },
    { header: "Estimasi nilai", key: "estValue", width: 18, style: { numFmt: rp } },
  ];
  st.addRows(r.stock);
  head(st);

  const d = wb.addWorksheet("Barang Masuk-Keluar");
  d.columns = [
    { header: "Tanggal", key: "date", width: 12 },
    { header: "Arah", key: "arah", width: 8 },
    { header: "Gudang", key: "gudang", width: 22 },
    { header: "Komoditas", key: "komoditas", width: 18 },
    { header: "Karung", key: "karung", width: 9 },
    { header: "Kotor (kg)", key: "kotor", width: 12 },
    { header: "Bersih (kg)", key: "bersih", width: 12 },
    { header: "Kadar air %", key: "kadarAir", width: 11 },
    { header: "Grade", key: "grade", width: 10 },
    { header: "Kontak", key: "kontak", width: 20 },
    { header: "Harga/kg", key: "harga", width: 12, style: { numFmt: rp } },
    { header: "Catatan", key: "catatan", width: 30 },
  ];
  d.addRows(r.detail.map((x) => ({ ...x, date: isoDay(new Date(x.date)) })));
  head(d);

  const k = wb.addWorksheet("Kas & Biaya");
  k.columns = [
    { header: "Tanggal", key: "date", width: 12 },
    { header: "Jenis", key: "jenis", width: 14 },
    { header: "Kategori", key: "kategori", width: 20 },
    { header: "Nominal", key: "nominal", width: 16, style: { numFmt: rp } },
    { header: "Dibayar oleh", key: "dibayarOleh", width: 16 },
    { header: "Keterangan", key: "keterangan", width: 36 },
  ];
  k.addRows(r.kasDetail.map((x) => ({ ...x, date: isoDay(new Date(x.date)) })));
  head(k);

  const u = wb.addWorksheet("Utang-Piutang");
  u.columns = [
    { header: "Jenis", key: "kind", width: 10 },
    { header: "Kontak", key: "name", width: 24 },
    { header: "Total", key: "amount", width: 16, style: { numFmt: rp } },
    { header: "Sudah dibayar", key: "paid", width: 16, style: { numFmt: rp } },
    { header: "Sisa", key: "remaining", width: 16, style: { numFmt: rp } },
  ];
  u.addRows([...r.utang.items, ...r.piutang.items].map((x) => ({ ...x, name: x.contact.name })));
  head(u);

  const buf = await wb.xlsx.writeBuffer();
  const name = `rekap-${label.toLowerCase()}-${isoDay(new Date(r.from))}.xlsx`;
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
});

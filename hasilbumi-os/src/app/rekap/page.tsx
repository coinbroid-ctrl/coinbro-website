"use client";
import { useState } from "react";
import type { Recap } from "@/lib/analytics";
import { api, qs, useApi } from "@/lib/client";
import { isoDay, kg, num, rupiah, tgl, waLink, SHIPMENT_STATUS_LABEL } from "@/lib/format";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, PageTitle, Segmented, Skeleton } from "@/components/ui";
import { Input } from "@/components/form";

type Period = "harian" | "mingguan" | "bulanan" | "custom";
type Resp = { recap: Recap; label: string; waText: string; bossPhone: string };

export default function RekapPage() {
  const { warehouseId, toast, settings } = useApp();
  const [period, setPeriod] = useState<Period>("harian");
  const [ref, setRef] = useState(isoDay());
  const [from, setFrom] = useState(isoDay(new Date(Date.now() - 6 * 864e5)));
  const [to, setTo] = useState(isoDay());
  const [ai, setAi] = useState<{ key: string; summary: string; waText: string } | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const query = qs({ period, ref, warehouseId, ...(period === "custom" ? { from, to } : {}) });
  const { data } = useApi<Resp>("/api/recap" + query);
  const aiForThis = ai?.key === query ? ai : null;
  const text = aiForThis?.waText ?? data?.waText ?? "";
  const r = data?.recap;
  const phone = data?.bossPhone || settings.bossPhone || "";

  const runAI = async () => {
    setAiBusy(true);
    try {
      const res = await api<{ summary: string; waText: string }>("/api/recap/summary" + query, { method: "POST" });
      setAi({ key: query, ...res });
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setAiBusy(false);
    }
  };

  const pdf = async () => {
    if (!r || !data) return;
    const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    doc.setFillColor(4, 9, 6);
    doc.rect(0, 0, W, 26, "F");
    doc.setTextColor(155, 225, 93);
    doc.setFontSize(16);
    doc.text(`Rekap ${data.label} - HasilBumi OS`, 12, 12);
    doc.setFontSize(10);
    doc.setTextColor(232, 193, 90);
    doc.text(`${r.warehouseName}  |  ${tgl(r.from)} s/d ${tgl(r.to)}`, 12, 20);
    doc.setTextColor(20, 20, 20);
    let y = 32;
    const table = (title: string, head: string[], body: (string | number)[][]) => {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(title, 12, y);
      doc.setFont("helvetica", "normal");
      autoTable(doc, {
        startY: y + 2,
        head: [head],
        body: body.length ? body : [["(tidak ada)", ...head.slice(1).map(() => "")]],
        theme: "grid",
        styles: { fontSize: 8.5, cellPadding: 1.6 },
        headStyles: { fillColor: [34, 70, 40], textColor: [233, 245, 236] },
        margin: { left: 12, right: 12 },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    };
    table(
      "Ringkasan Kas",
      ["Pos", "Nilai"],
      [
        ["Pemasukan", rupiah(r.kas.pemasukan)],
        ["Pengeluaran", rupiah(r.kas.pengeluaran)],
        ["Biaya operasional", rupiah(r.kas.biaya)],
        ["Saldo kas gudang", rupiah(r.kas.saldoAkhir)],
        ["Utang ke pengepul (belum lunas)", rupiah(r.utang.total)],
        ["Piutang pembeli (belum lunas)", rupiah(r.piutang.total)],
      ],
    );
    table("Barang Masuk", ["Komoditas", "Karung", "Berat bersih", "Nilai"], r.masuk.map((m) => [m.commodity, num(m.sacks), kg(m.netKg), m.value ? rupiah(m.value) : "-"]));
    table("Barang Keluar", ["Komoditas", "Karung", "Berat bersih", "Nilai"], r.keluar.map((m) => [m.commodity, num(m.sacks), kg(m.netKg), m.value ? rupiah(m.value) : "-"]));
    table("Stok Akhir", ["Gudang", "Komoditas", "Karung", "Berat"], r.stock.map((s) => [s.warehouseName, s.commodityName, num(s.sacks), kg(s.netKg)]));
    table("Biaya per Kategori", ["Kategori", "Total"], r.kas.biayaPerKategori.map((b) => [b.key, rupiah(b.total)]));
    table("Biaya Dibayar Oleh", ["Pembayar", "Total"], r.kas.biayaPerPembayar.map((b) => [b.key, rupiah(b.total)]));
    table("Utang & Piutang Belum Lunas", ["Jenis", "Kontak", "Sisa"], [...r.utang.items, ...r.piutang.items].map((d) => [d.kind, d.contact.name, rupiah(d.remaining)]));
    if (r.pengiriman.length)
      table("Pengiriman", ["Tanggal", "Kendaraan", "Tujuan", "Berat", "Status"], r.pengiriman.map((s) => [tgl(s.date), `${s.vehicle} ${s.plate ?? ""}`, s.destination, kg(s.weightKg), SHIPMENT_STATUS_LABEL[s.status]]));
    table(
      "Detail Barang",
      ["Tgl", "Arah", "Komoditas", "Krg", "Kotor", "Bersih", "Kontak", "Harga/kg"],
      r.detail.map((d) => [tgl(d.date), d.arah, d.komoditas, num(d.karung), num(d.kotor, 1), num(d.bersih, 1), d.kontak, d.harga ? rupiah(d.harga) : "-"]),
    );
    if (r.anomalies.length) table("Perlu Dicek", ["Masalah", "Detail"], r.anomalies.map((a) => [a.title, a.detail]));
    if (aiForThis) {
      if (y > 250) {
        doc.addPage();
        y = 16;
      }
      doc.setFont("helvetica", "bold");
      doc.text("Ringkasan AI", 12, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(doc.splitTextToSize(aiForThis.summary.replace(/\*/g, "").replace(/[^\x20-\x7E\n]/g, ""), W - 24), 12, y + 6);
    }
    doc.save(`rekap-${data.label.toLowerCase()}-${isoDay(new Date(r.from))}.pdf`);
  };

  return (
    <div className="space-y-4">
      <PageTitle title="Rekap" sub="Kirim ke bos via WhatsApp, PDF, atau Excel" />
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { value: "harian", label: "Harian" },
          { value: "mingguan", label: "Mingguan" },
          { value: "bulanan", label: "Bulanan" },
          { value: "custom", label: "Pilih" },
        ]}
      />
      {period === "custom" ? (
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      ) : (
        <Input type="date" value={ref} onChange={(e) => setRef(e.target.value)} />
      )}

      {!r ? (
        <Skeleton className="h-64" />
      ) : (
        <>
          <div className="text-center text-sm text-muted">
            {r.warehouseName} · {tgl(r.from)}
            {tgl(r.from) !== tgl(r.to) && ` – ${tgl(r.to)}`}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Card className="p-3">
              <div className="text-[11px] text-muted">Masuk</div>
              <div className="font-bold text-neon">{kg(r.masuk.reduce((s, m) => s + m.netKg, 0))}</div>
              <div className="text-xs text-muted">{num(r.masuk.reduce((s, m) => s + m.sacks, 0))} karung</div>
            </Card>
            <Card className="p-3">
              <div className="text-[11px] text-muted">Keluar</div>
              <div className="font-bold text-gold">{kg(r.keluar.reduce((s, m) => s + m.netKg, 0))}</div>
              <div className="text-xs text-muted">{num(r.keluar.reduce((s, m) => s + m.sacks, 0))} karung</div>
            </Card>
            <Card className="p-3">
              <div className="text-[11px] text-muted">Biaya operasional</div>
              <div className="font-bold">{rupiah(r.kas.biaya)}</div>
            </Card>
            <Card className="p-3">
              <div className="text-[11px] text-muted">Saldo kas</div>
              <div className={`font-bold ${r.kas.saldoAkhir < 0 ? "text-red-300" : "text-neon"}`}>{rupiah(r.kas.saldoAkhir)}</div>
            </Card>
          </div>

          {r.anomalies.length > 0 && (
            <Card className="space-y-2 border-warn/30">
              <div className="text-xs font-bold uppercase tracking-wider text-warn">⚠️ Deteksi kejanggalan ({r.anomalies.length})</div>
              {r.anomalies.slice(0, 10).map((a, i) => (
                <div key={i} className="text-sm">
                  <Badge tone={a.level === "tinggi" ? "danger" : a.level === "sedang" ? "warn" : "muted"}>{a.level}</Badge> <b>{a.title}</b>
                  <div className="text-xs text-muted">{a.detail}</div>
                </div>
              ))}
            </Card>
          )}

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-muted">Pratinjau pesan WhatsApp</div>
              <Button size="sm" variant="outline" onClick={runAI} loading={aiBusy}>
                ✨ {aiForThis ? "Ulangi ringkasan AI" : "Ringkasan AI"}
              </Button>
            </div>
            <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-black/40 p-3 font-sans text-[13px] leading-relaxed text-white/85">{text}</pre>
          </Card>

          <a href={waLink(phone, text)} target="_blank" rel="noreferrer" className="block">
            <Button size="lg" className="w-full">
              💬 Kirim ke WA {settings.bossName || "Bos"}
            </Button>
          </a>
          {!phone && <div className="-mt-2 text-center text-xs text-muted">No. WA bos belum diisi (Pengaturan) — WhatsApp akan minta pilih kontak.</div>}
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="ghost"
              onClick={async () => {
                await navigator.clipboard.writeText(text);
                toast("Teks disalin");
              }}
            >
              📋 Salin
            </Button>
            <Button variant="ghost" onClick={pdf}>
              📄 PDF
            </Button>
            <a href={"/api/recap/xlsx" + query}>
              <Button variant="ghost" className="w-full">
                📊 Excel
              </Button>
            </a>
          </div>
        </>
      )}
    </div>
  );
}

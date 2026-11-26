"use client";
import { useEffect, useState } from "react";
import { api, refreshAll, useApi } from "@/lib/client";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, PageTitle, Segmented, Sheet } from "@/components/ui";
import { EntityForm, Input, Label } from "@/components/form";
import { commodityFields, warehouseFields } from "@/components/fields";
import { RecordSheet, type AnyRow } from "@/components/records";

export default function PengaturanPage() {
  const { liteSetting, setLiteSetting, lite, liteReason, settings, warehouses, commodities, toast } = useApp();
  const { data: ai } = useApi<{ enabled: boolean; model: string }>("/api/ai/status");
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [addW, setAddW] = useState(false);
  const [addC, setAddC] = useState(false);
  const [editW, setEditW] = useState<AnyRow | null>(null);
  const [editC, setEditC] = useState<AnyRow | null>(null);
  useEffect(() => setForm({ bossName: "", bossPhone: "", ownerName: "", payers: "Kas Gudang,Bos,Cici", ...settings }), [settings]);

  const save = async () => {
    setBusy(true);
    try {
      const payers = form.payers
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!payers.includes("Kas Gudang")) payers.unshift("Kas Gudang");
      await api("/api/settings", { method: "PUT", json: { ...form, payers: payers.join(",") } });
      await refreshAll();
      toast("Pengaturan disimpan");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageTitle title="Pengaturan" />

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-bold">⚡ Mode Ringan</div>
          <Badge tone={lite ? "gold" : "neon"}>{lite ? "AKTIF" : "3D aktif"}</Badge>
        </div>
        <p className="text-sm text-muted">Matikan 3D, blur & animasi untuk HP lemah atau hemat baterai.{liteReason && ` Terdeteksi: ${liteReason}.`}</p>
        <Segmented
          value={liteSetting}
          onChange={setLiteSetting}
          options={[
            { value: "auto", label: "Otomatis" },
            { value: "on", label: "Nyala" },
            { value: "off", label: "Mati" },
          ]}
        />
      </Card>

      <Card className="space-y-3">
        <div className="font-bold">💬 WhatsApp & orang</div>
        <label className="block">
          <Label>Nama Anda (kepala gudang)</Label>
          <Input value={form.ownerName ?? ""} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <Label>Nama bos</Label>
            <Input value={form.bossName ?? ""} onChange={(e) => setForm({ ...form, bossName: e.target.value })} />
          </label>
          <label className="block">
            <Label>No. WA bos</Label>
            <Input type="tel" placeholder="08…" value={form.bossPhone ?? ""} onChange={(e) => setForm({ ...form, bossPhone: e.target.value })} />
          </label>
        </div>
        <label className="block">
          <Label hint="pisahkan dengan koma">Pilihan “dibayar oleh”</Label>
          <Input value={form.payers ?? ""} onChange={(e) => setForm({ ...form, payers: e.target.value })} />
        </label>
        <Button className="w-full" onClick={save} loading={busy}>
          Simpan
        </Button>
      </Card>

      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="font-bold">🏚️ Gudang</div>
          <Button size="sm" onClick={() => setAddW(true)}>
            ＋ Gudang
          </Button>
        </div>
        {warehouses.map((w) => (
          <button key={w.id} onClick={() => setEditW(w as AnyRow)} className="flex w-full justify-between rounded-2xl bg-white/5 px-3 py-3 text-left text-sm">
            <span className="font-semibold">{w.name}</span>
            <span className="text-muted">{w.location}</span>
          </button>
        ))}
      </Card>

      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="font-bold">🌾 Komoditas</div>
          <Button size="sm" onClick={() => setAddC(true)}>
            ＋ Komoditas
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {commodities.map((c) => (
            <button key={c.id} onClick={() => setEditC(c as AnyRow)} className="flex items-center gap-2 rounded-full bg-white/5 px-3 py-2 text-sm font-semibold">
              <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />
              {c.name}
            </button>
          ))}
        </div>
      </Card>

      <Card className="space-y-2">
        <div className="font-bold">✨ AI</div>
        {ai ? (
          ai.enabled ? (
            <div className="text-sm text-neon">Aktif · model {ai.model}</div>
          ) : (
            <div className="text-sm text-warn">Belum aktif — isi ANTHROPIC_API_KEY di .env server.</div>
          )
        ) : null}
        <p className="text-xs text-muted">API key hanya disimpan di server, tidak pernah dikirim ke HP.</p>
      </Card>

      <Button
        variant="ghost"
        className="w-full"
        onClick={async () => {
          await api("/api/auth/logout", { method: "POST" });
          window.location.href = "/masuk";
        }}
      >
        🚪 Keluar
      </Button>

      <Sheet open={addW} onClose={() => setAddW(false)} title="Gudang baru">
        <EntityForm entity="warehouse" fields={warehouseFields} onDone={() => setAddW(false)} />
      </Sheet>
      <Sheet open={addC} onClose={() => setAddC(false)} title="Komoditas baru">
        <EntityForm entity="commodity" fields={commodityFields} initial={{ color: "#9BE15D" }} onDone={() => setAddC(false)} />
      </Sheet>
      <RecordSheet entity="warehouse" row={editW} fields={warehouseFields} title="Edit gudang" onClose={() => setEditW(null)} />
      <RecordSheet entity="commodity" row={editC} fields={commodityFields} title="Edit komoditas" onClose={() => setEditC(null)} />
    </div>
  );
}

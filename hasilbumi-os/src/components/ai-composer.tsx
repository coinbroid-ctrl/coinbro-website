"use client";
import { useEffect, useRef, useState } from "react";
import { api, compressImage, refreshAll, uploadPhoto, useApi } from "@/lib/client";
import { CASH_KIND_LABEL, EXPENSE_CATEGORIES, INCOME_CATEGORIES, OUTCOME_CATEGORIES, kg, num, parseNum, rupiah } from "@/lib/format";
import type { DraftCash, DraftDebt, DraftMovement, ResolvedDraft } from "@/lib/draft";
import { useApp } from "./providers";
import { Badge, Button, Card, cx } from "./ui";
import { Input, Label, Select } from "./form";

const EXAMPLES = [
  "masuk 20 karung cengkeh 1.150 kg dari Pak Udin, bayar 5 juta dulu",
  "upah buruh bongkar 450 ribu, makan 150rb dibayar Cici",
  "jual 60 karung mente gelondong 4.700 kg ke CV Rempah Surabaya harga 24.500, baru transfer 50 juta",
];

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void;
  onend: () => void;
  onerror: (e: { error: string }) => void;
  start: () => void;
  stop: () => void;
};

function useSpeech(onText: (t: string) => void) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    setSupported(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);
  const start = (onError: (m: string) => void) => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const C = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!C) return onError("HP ini belum mendukung input suara. Pakai Chrome terbaru.");
    const r = new C();
    r.lang = "id-ID";
    r.interimResults = true;
    r.continuous = false;
    r.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      onText(t);
    };
    r.onend = () => setListening(false);
    r.onerror = (e) => {
      setListening(false);
      if (e.error !== "no-speech" && e.error !== "aborted") onError("Mikrofon: " + e.error);
    };
    rec.current = r;
    r.start();
    setListening(true);
  };
  const stop = () => rec.current?.stop();
  return { listening, supported, start, stop };
}

export function AIComposer({ onSaved, compact }: { onSaved?: () => void; compact?: boolean }) {
  const { warehouseId, toast } = useApp();
  const { data: status } = useApi<{ enabled: boolean }>("/api/ai/status");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"" | "text" | "scan" | "save">("");
  const [draft, setDraft] = useState<ResolvedDraft | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const speech = useSpeech(setText);

  const run = async (body: Record<string, unknown>, mode: "text" | "scan") => {
    setBusy(mode);
    try {
      const d = await api<ResolvedDraft>("/api/ai/draft", { method: "POST", json: { ...body, warehouseId } });
      if (!d.movements.length && !d.cash.length && !d.debts.length) toast(d.ringkasan || "Tidak ada transaksi yang terbaca", "err");
      setDraft(d);
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy("");
    }
  };

  const onScan = async (f: File) => {
    setBusy("scan");
    try {
      const { blob, base64 } = await compressImage(f, 1600, 0.85);
      const url = await uploadPhoto(blob);
      setPhoto(url);
      await run({ image: { data: base64, mediaType: "image/jpeg" }, photoUrl: url, text: text || undefined }, "scan");
    } catch (e) {
      toast((e as Error).message, "err");
      setBusy("");
    }
  };

  const commit = async () => {
    if (!draft) return;
    const missingW = draft.movements.find((m) => !m.warehouseId && !m.warehouseName);
    if (missingW) return toast("Pilih gudang untuk setiap barang dulu", "err");
    setBusy("save");
    try {
      await api("/api/ai/commit", { method: "POST", json: draft });
      toast("Transaksi tersimpan");
      await refreshAll();
      setDraft(null);
      setText("");
      setPhoto(null);
      onSaved?.();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy("");
    }
  };

  if (status && !status.enabled)
    return (
      <Card className="border-warn/30">
        <div className="font-semibold text-warn">AI belum aktif</div>
        <p className="mt-1 text-sm text-muted">
          Isi <code className="text-white">ANTHROPIC_API_KEY</code> di file <code>.env</code> server lalu jalankan ulang. Sementara itu, pakai form manual di
          halaman Catat.
        </p>
      </Card>
    );

  if (draft)
    return (
      <DraftReview
        draft={draft}
        setDraft={setDraft}
        photo={photo}
        onCancel={() => setDraft(null)}
        onCommit={commit}
        saving={busy === "save"}
      />
    );

  return (
    <div className="space-y-3">
      <div className="relative">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ketik atau tekan 🎤 lalu bicara… mis. “masuk 20 karung cengkeh 1.150 kg dari Pak Udin, bayar 5 juta dulu”"
          className={cx(
            "min-h-[120px] w-full rounded-3xl border border-white/10 bg-black/30 p-4 pr-16 text-[16px] outline-none focus:border-neon/60",
            speech.listening && "border-neon neon-ring",
          )}
        />
        <button
          type="button"
          onClick={() => (speech.listening ? speech.stop() : speech.start((m) => toast(m, "err")))}
          className={cx(
            "absolute bottom-3 right-3 grid h-12 w-12 place-items-center rounded-full text-xl",
            speech.listening ? "animate-pulse bg-neon text-[#06120a]" : "bg-white/10",
            !speech.supported && "opacity-40",
          )}
          aria-label="Input suara"
        >
          🎤
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" onClick={() => text.trim() && run({ text }, "text")} loading={busy === "text"} disabled={!text.trim() || !!busy}>
          ✨ Proses
        </Button>
        <Button size="lg" variant="gold" onClick={() => fileRef.current?.click()} loading={busy === "scan"} disabled={!!busy}>
          📷 Scan nota
        </Button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onScan(f);
          e.target.value = "";
        }}
      />
      {!compact && (
        <div className="space-y-1.5">
          <div className="text-xs text-muted">Contoh (ketuk untuk coba):</div>
          {EXAMPLES.map((x) => (
            <button key={x} onClick={() => setText(x)} className="block w-full rounded-2xl bg-white/5 px-3 py-2 text-left text-[13px] text-white/80">
              “{x}”
            </button>
          ))}
        </div>
      )}
      <p className="text-center text-[11px] text-muted">AI hanya membuat draf. Data baru tersimpan setelah Anda cek & konfirmasi.</p>
    </div>
  );
}

/* ---------------- Review draf ---------------- */

function DraftReview({
  draft,
  setDraft,
  photo,
  onCancel,
  onCommit,
  saving,
}: {
  draft: ResolvedDraft;
  setDraft: (d: ResolvedDraft) => void;
  photo: string | null;
  onCancel: () => void;
  onCommit: () => void;
  saving: boolean;
}) {
  const { warehouses, commodities, contacts, payers } = useApp();
  const upd = <K extends "movements" | "cash" | "debts">(k: K, i: number, patch: Partial<ResolvedDraft[K][number]>) =>
    setDraft({ ...draft, [k]: draft[k].map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const del = (k: "movements" | "cash" | "debts", i: number) => {
    const next = { ...draft, [k]: draft[k].filter((_, j) => j !== i) };
    if (k === "movements")
      next.cash = next.cash.map((c) =>
        c.movementIndex === null ? c : { ...c, movementIndex: c.movementIndex === i ? null : c.movementIndex > i ? c.movementIndex - 1 : c.movementIndex },
      );
    setDraft(next);
  };
  const contactByName = (name: string) => contacts.find((c) => c.name.toLowerCase() === name.trim().toLowerCase())?.id ?? null;
  const total = draft.movements.length + draft.cash.length + draft.debts.length;

  return (
    <div className="space-y-3">
      <Card className="border-neon/30">
        <div className="text-xs font-semibold uppercase tracking-wider text-neon">AI memahami</div>
        <p className="mt-1 text-[15px]">{draft.ringkasan}</p>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="Nota" className="mt-3 max-h-40 rounded-2xl object-contain" />
        )}
      </Card>
      {draft.peringatan.map((p, i) => (
        <div key={i} className="rounded-2xl border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-warn">
          ⚠️ {p}
        </div>
      ))}

      <datalist id="dl-contacts">
        {contacts.map((c) => (
          <option key={c.id} value={c.name} />
        ))}
      </datalist>

      {draft.movements.map((m: DraftMovement, i) => (
        <Card key={"m" + i} className="space-y-3">
          <div className="flex items-center justify-between">
            <Badge tone={m.direction === "IN" ? "neon" : "gold"}>{m.direction === "IN" ? "📥 Barang masuk" : "📤 Barang keluar"}</Badge>
            <button onClick={() => del("movements", i)} className="text-sm text-red-300">
              Hapus
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2">
              <Label>Gudang</Label>
              <Select
                value={m.warehouseId ?? (m.warehouseName ? "__new" : "")}
                onChange={(e) => upd("movements", i, { warehouseId: e.target.value === "__new" ? null : e.target.value || null })}
              >
                <option value="">— pilih gudang —</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
                {!m.warehouseId && m.warehouseName && <option value="__new">Baru: {m.warehouseName}</option>}
              </Select>
            </div>
            <div className="col-span-2">
              <Label hint={!m.commodityId ? "akan dibuat baru" : undefined}>Komoditas</Label>
              <Select
                value={m.commodityId ?? "__new"}
                onChange={(e) => {
                  const c = commodities.find((x) => x.id === e.target.value);
                  upd("movements", i, c ? { commodityId: c.id, commodityName: c.name } : { commodityId: null });
                }}
              >
                {commodities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                {!m.commodityId && <option value="__new">Baru: {m.commodityName}</option>}
              </Select>
            </div>
            <NumField label="Karung" value={m.sacks} onChange={(v) => upd("movements", i, { sacks: Math.round(v ?? 0) })} />
            <NumField label="Berat kotor (kg)" value={m.grossKg} onChange={(v) => upd("movements", i, { grossKg: v ?? 0 })} fmt={kg} />
            <NumField label="Berat bersih (kg)" value={m.netKg} onChange={(v) => upd("movements", i, { netKg: v })} fmt={kg} />
            <NumField label="Harga/kg" value={m.pricePerKg} onChange={(v) => upd("movements", i, { pricePerKg: v })} fmt={rupiah} />
            <NumField label="Kadar air %" value={m.moisture} onChange={(v) => upd("movements", i, { moisture: v })} />
            <div>
              <Label>Grade</Label>
              <Input value={m.grade ?? ""} onChange={(e) => upd("movements", i, { grade: e.target.value || null })} />
            </div>
            <div className="col-span-2">
              <Label hint={m.contactName && !m.contactId ? "kontak baru" : undefined}>{m.direction === "IN" ? "Pengepul" : "Pembeli"}</Label>
              <Input
                list="dl-contacts"
                value={m.contactName ?? ""}
                onChange={(e) => upd("movements", i, { contactName: e.target.value || null, contactId: contactByName(e.target.value) })}
              />
            </div>
            <div className="col-span-2">
              <Label>Tanggal</Label>
              <Input type="date" value={m.date} onChange={(e) => upd("movements", i, { date: e.target.value })} />
            </div>
          </div>
          {m.pricePerKg ? (
            <div className="text-right text-sm text-muted">
              Total: <span className="font-semibold text-gold">{rupiah((m.netKg ?? m.grossKg) * m.pricePerKg)}</span>
              {m.sacks > 0 && <> · {num((m.netKg ?? m.grossKg) / m.sacks, 1)} kg/karung</>}
            </div>
          ) : null}
        </Card>
      ))}

      {draft.cash.map((c: DraftCash, i) => (
        <Card key={"c" + i} className="space-y-3">
          <div className="flex items-center justify-between">
            <Badge tone={c.kind === "PEMASUKAN" ? "neon" : "gold"}>💰 {CASH_KIND_LABEL[c.kind]}</Badge>
            <button onClick={() => del("cash", i)} className="text-sm text-red-300">
              Hapus
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Jenis</Label>
              <Select value={c.kind} onChange={(e) => upd("cash", i, { kind: e.target.value as DraftCash["kind"] })}>
                {Object.entries(CASH_KIND_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Kategori</Label>
              <Select value={c.category} onChange={(e) => upd("cash", i, { category: e.target.value })}>
                {[...new Set([c.category, ...(c.kind === "BIAYA" ? EXPENSE_CATEGORIES : c.kind === "PEMASUKAN" ? INCOME_CATEGORIES : OUTCOME_CATEGORIES)])].map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </Select>
            </div>
            <NumField label="Nominal" value={c.amount} onChange={(v) => upd("cash", i, { amount: v ?? 0 })} fmt={rupiah} />
            {c.kind !== "PEMASUKAN" && (
              <div>
                <Label>Dibayar oleh</Label>
                <Select value={c.paidBy} onChange={(e) => upd("cash", i, { paidBy: e.target.value })}>
                  {[...new Set([c.paidBy, ...payers])].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </Select>
              </div>
            )}
            <div className="col-span-2">
              <Label>Kontak</Label>
              <Input
                list="dl-contacts"
                value={c.contactName ?? ""}
                onChange={(e) => upd("cash", i, { contactName: e.target.value || null, contactId: contactByName(e.target.value) })}
              />
            </div>
            <div className="col-span-2">
              <Label>Keterangan</Label>
              <Input value={c.description ?? ""} onChange={(e) => upd("cash", i, { description: e.target.value || null })} />
            </div>
          </div>
        </Card>
      ))}

      {draft.debts.map((d: DraftDebt, i) => (
        <Card key={"d" + i} className="space-y-3">
          <div className="flex items-center justify-between">
            <Badge tone="danger">🧾 {d.kind === "UTANG" ? "Utang ke pengepul" : "Piutang pembeli"}</Badge>
            <button onClick={() => del("debts", i)} className="text-sm text-red-300">
              Hapus
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="col-span-2">
              <Label>Kontak</Label>
              <Input list="dl-contacts" value={d.contactName} onChange={(e) => upd("debts", i, { contactName: e.target.value, contactId: contactByName(e.target.value) })} />
            </div>
            <NumField label="Nominal" value={d.amount} onChange={(v) => upd("debts", i, { amount: v ?? 0 })} fmt={rupiah} />
            <div>
              <Label>Jatuh tempo</Label>
              <Input type="date" value={d.dueDate ?? ""} onChange={(e) => upd("debts", i, { dueDate: e.target.value || null })} />
            </div>
          </div>
        </Card>
      ))}

      <div className="sticky bottom-0 grid grid-cols-3 gap-2 bg-gradient-to-t from-[#0a140e] pt-3">
        <Button variant="ghost" size="lg" onClick={onCancel}>
          Ulangi
        </Button>
        <Button size="lg" className="col-span-2" onClick={onCommit} loading={saving} disabled={!total}>
          ✅ Konfirmasi & simpan ({total})
        </Button>
      </div>
    </div>
  );
}

function NumField({ label, value, onChange, fmt }: { label: string; value: number | null; onChange: (v: number | null) => void; fmt?: (n: number) => string }) {
  const [raw, setRaw] = useState(value === null ? "" : String(value).replace(".", ","));
  return (
    <div>
      <Label hint={fmt && value !== null ? fmt(value) : undefined}>{label}</Label>
      <Input
        inputMode="decimal"
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value);
          onChange(e.target.value.trim() ? parseNum(e.target.value) : null);
        }}
      />
    </div>
  );
}

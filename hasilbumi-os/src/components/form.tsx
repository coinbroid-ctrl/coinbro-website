"use client";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { api, compressImage, refreshAll, uploadPhoto } from "@/lib/client";
import { CONTACT_TYPE_LABEL, isoDay, parseNum, rupiah, num } from "@/lib/format";
import { useApp } from "./providers";
import { Button, cx } from "./ui";

export type FieldDef = {
  name: string;
  label: string;
  type: "text" | "number" | "money" | "kg" | "date" | "select" | "textarea" | "photo" | "contact" | "warehouse" | "commodity" | "tel";
  options?: { value: string; label: string }[];
  contactTypes?: string[];
  required?: boolean;
  half?: boolean;
  placeholder?: string;
  hint?: string;
  /** dikunci saat edit (mis. tanggal asli) */
  lockOnEdit?: boolean;
  show?: (v: Record<string, unknown>) => boolean;
};

const base =
  "w-full rounded-2xl border border-white/10 bg-black/30 px-4 text-white placeholder:text-white/30 outline-none focus:border-neon/60 focus:ring-2 focus:ring-neon/20 disabled:opacity-60";

export function Label({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-semibold text-white/80">
      <span>{children}</span>
      {hint && <span className="text-[11px] font-normal text-muted">{hint}</span>}
    </div>
  );
}

export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(base, "h-13 min-h-[52px]", p.className)} />;
}
export function Select(p: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(base, "h-13 min-h-[52px] appearance-none bg-[#0b140e]", p.className)} />;
}

function ContactPicker({ value, onChange, types, disabled }: { value: string; onChange: (v: string) => void; types?: string[]; disabled?: boolean }) {
  const { contacts, toast } = useApp();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const list = contacts.filter((c) => !types || types.includes(c.type));
  const add = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const c = await api<{ id: string }>("/api/data/contact", { method: "POST", json: { name, type: types?.[0] ?? "LAINNYA" } });
      await refreshAll();
      onChange(c.id);
      setAdding(false);
      setName("");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };
  if (adding)
    return (
      <div className="flex gap-2">
        <Input autoFocus placeholder="Nama kontak baru" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="button" onClick={add} loading={busy} className="shrink-0">
          Simpan
        </Button>
        <Button type="button" variant="ghost" onClick={() => setAdding(false)} className="shrink-0 px-3">
          ×
        </Button>
      </div>
    );
  return (
    <Select
      disabled={disabled}
      value={value}
      onChange={(e) => (e.target.value === "__new" ? setAdding(true) : onChange(e.target.value))}
    >
      <option value="">— pilih —</option>
      {list.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name} · {CONTACT_TYPE_LABEL[c.type] ?? c.type}
        </option>
      ))}
      <option value="__new">＋ Tambah kontak baru…</option>
    </Select>
  );
}

function PhotoField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const { toast } = useApp();
  return (
    <div className="flex items-center gap-3">
      {value ? (
        <a href={value} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Foto nota" className="h-16 w-16 rounded-xl object-cover" />
        </a>
      ) : (
        <div className="grid h-16 w-16 place-items-center rounded-xl border border-dashed border-white/20 text-2xl">🧾</div>
      )}
      <Button type="button" variant="ghost" loading={busy} onClick={() => ref.current?.click()}>
        {value ? "Ganti foto" : "📷 Foto nota"}
      </Button>
      {value && (
        <button type="button" className="text-sm text-muted" onClick={() => onChange("")}>
          Hapus
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          setBusy(true);
          try {
            const { blob } = await compressImage(f);
            onChange(await uploadPhoto(blob));
          } catch (err) {
            toast((err as Error).message, "err");
          } finally {
            setBusy(false);
            e.target.value = "";
          }
        }}
      />
    </div>
  );
}

/** Input satu field berdasarkan definisi. */
export function FieldInput({ f, value, set, editing }: { f: FieldDef; value: unknown; set: (v: unknown) => void; editing: boolean }) {
  const { warehouses, commodities } = useApp();
  const v = value === null || value === undefined ? "" : String(value);
  const locked = editing && f.lockOnEdit;
  const numPreview = useMemo(() => {
    if (f.type !== "money" && f.type !== "kg") return null;
    const n = parseNum(v);
    if (n === null || !v) return null;
    return f.type === "money" ? rupiah(n) : `${num(n, 1)} kg`;
  }, [v, f.type]);
  let el: ReactNode;
  switch (f.type) {
    case "textarea":
      el = <textarea className={cx(base, "min-h-[88px] py-3")} placeholder={f.placeholder} value={v} onChange={(e) => set(e.target.value)} />;
      break;
    case "select":
      el = (
        <Select value={v} onChange={(e) => set(e.target.value)} disabled={locked}>
          {!f.required && <option value="">— pilih —</option>}
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      );
      break;
    case "warehouse":
      el = (
        <Select value={v} onChange={(e) => set(e.target.value)}>
          <option value="">— pilih gudang —</option>
          {warehouses.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </Select>
      );
      break;
    case "commodity":
      el = (
        <Select value={v} onChange={(e) => set(e.target.value)}>
          <option value="">— pilih komoditas —</option>
          {commodities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      );
      break;
    case "contact":
      el = <ContactPicker value={v} onChange={set} types={f.contactTypes} />;
      break;
    case "photo":
      el = <PhotoField value={v} onChange={set} />;
      break;
    case "date":
      el = <Input type="date" value={v.slice(0, 10)} onChange={(e) => set(e.target.value)} disabled={locked} />;
      break;
    default:
      el = (
        <Input
          type={f.type === "tel" ? "tel" : "text"}
          inputMode={f.type === "number" || f.type === "money" || f.type === "kg" ? "decimal" : undefined}
          placeholder={f.placeholder}
          value={v}
          onChange={(e) => set(e.target.value)}
          disabled={locked}
        />
      );
  }
  return (
    <label className={cx("block", f.half ? "col-span-1" : "col-span-2")}>
      <Label hint={locked ? "🔒 tanggal asli terkunci" : (numPreview ?? f.hint)}>
        {f.label}
        {f.required && <span className="text-neon"> *</span>}
      </Label>
      {el}
    </label>
  );
}

/** Form generik untuk satu jenis data (buat baru / edit). */
export function EntityForm({
  entity,
  fields,
  initial,
  id,
  onDone,
  submitLabel,
  transform,
  endpoint,
  extra,
}: {
  entity: string;
  fields: FieldDef[];
  initial?: Record<string, unknown>;
  id?: string;
  onDone?: (row: unknown) => void;
  submitLabel?: string;
  transform?: (v: Record<string, unknown>) => Record<string, unknown>;
  endpoint?: string;
  extra?: ReactNode;
}) {
  const { toast } = useApp();
  const [v, setV] = useState<Record<string, unknown>>(() => {
    const o: Record<string, unknown> = { ...initial };
    for (const f of fields) if (f.type === "date" && !o[f.name] && f.required) o[f.name] = isoDay();
    for (const f of fields) if (f.type === "date" && typeof o[f.name] === "string") o[f.name] = (o[f.name] as string).slice(0, 10);
    return o;
  });
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = fields.filter((f) => f.required && (f.show?.(v) ?? true) && (v[f.name] === undefined || v[f.name] === ""));
    if (missing.length) return toast(`Isi dulu: ${missing.map((m) => m.label).join(", ")}`, "err");
    setBusy(true);
    try {
      const body: Record<string, unknown> = {};
      for (const f of fields) if (f.show?.(v) ?? true) body[f.name] = v[f.name] ?? null;
      for (const [k, val] of Object.entries(v)) if (!(k in body) && !fields.some((f) => f.name === k)) body[k] = val;
      const payload = transform ? transform(body) : body;
      const row = id
        ? await api(`/api/data/${entity}/${id}`, { method: "PATCH", json: payload })
        : await api(endpoint ?? `/api/data/${entity}`, { method: "POST", json: payload });
      toast(id ? "Perubahan disimpan (data lama tersimpan di riwayat)" : "Tersimpan");
      await refreshAll();
      onDone?.(row);
    } catch (err) {
      toast((err as Error).message, "err");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {fields
          .filter((f) => f.show?.(v) ?? true)
          .map((f) => (
            <FieldInput key={f.name} f={f} value={v[f.name]} editing={!!id} set={(x) => setV((o) => ({ ...o, [f.name]: x }))} />
          ))}
      </div>
      {extra}
      <Button type="submit" size="lg" loading={busy} className="w-full">
        {submitLabel ?? (id ? "Simpan perubahan" : "Simpan")}
      </Button>
    </form>
  );
}

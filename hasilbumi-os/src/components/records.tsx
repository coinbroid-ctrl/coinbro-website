"use client";
import { useState, type ReactNode } from "react";
import { api, refreshAll, useApi } from "@/lib/client";
import { CASH_KIND_LABEL, KAS_GUDANG, kg, num, rupiah, tgl } from "@/lib/format";
import { EntityForm, type FieldDef } from "./form";
import { useApp } from "./providers";
import { Badge, Button, cx, Sheet } from "./ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type AnyRow = Record<string, any> & { id: string };

type Audit = { id: string; at: string; action: string; before: string | null; after: string | null; source: string };

const ACTION_LABEL: Record<string, string> = { CREATE: "Dibuat", UPDATE: "Diedit", DELETE: "Dihapus", RESTORE: "Dipulihkan" };
const SKIP = new Set(["updatedAt", "createdAt", "id"]);

export function diffAudit(a: Audit) {
  const b = a.before ? JSON.parse(a.before) : {};
  const n = a.after ? JSON.parse(a.after) : {};
  return Object.keys({ ...b, ...n })
    .filter((k) => !SKIP.has(k) && JSON.stringify(b[k]) !== JSON.stringify(n[k]))
    .map((k) => ({ key: k, from: b[k], to: n[k] }));
}

export function AuditTrail({ entity, id }: { entity: string; id: string }) {
  const { data } = useApi<Audit[]>(`/api/audit?entity=${entity}&entityId=${id}`);
  if (!data?.length) return null;
  return (
    <div className="space-y-2">
      <div className="text-xs font-bold uppercase tracking-wider text-muted">Riwayat perubahan</div>
      {data.map((a) => (
        <div key={a.id} className="rounded-2xl bg-white/5 p-3 text-xs">
          <div className="flex justify-between">
            <b>{ACTION_LABEL[a.action] ?? a.action}</b>
            <span className="text-muted">
              {tgl(a.at, true)} · {a.source}
            </span>
          </div>
          {a.action === "UPDATE" &&
            diffAudit(a).map((d) => (
              <div key={d.key} className="mt-1 text-white/70">
                {d.key}: <span className="text-red-300 line-through">{String(d.from ?? "-")}</span> → <span className="text-neon">{String(d.to ?? "-")}</span>
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}

/** Lembar detail + edit + hapus (soft delete) + riwayat untuk satu baris data. */
export function RecordSheet({
  entity,
  row,
  fields,
  title,
  onClose,
  children,
  transform,
}: {
  entity: string;
  row: AnyRow | null;
  fields: FieldDef[];
  title: string;
  onClose: () => void;
  children?: ReactNode;
  transform?: (v: Record<string, unknown>) => Record<string, unknown>;
}) {
  const { toast } = useApp();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    if (!row) return;
    setBusy(true);
    try {
      await api(`/api/data/${entity}/${row.id}`, { method: "DELETE" });
      toast("Dihapus (bisa dipulihkan di menu Riwayat)");
      await refreshAll();
      onClose();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };
  return (
    <Sheet open={!!row} onClose={onClose} title={title}>
      {row && (
        <div className="space-y-5">
          {children}
          <EntityForm key={row.id} entity={entity} fields={fields} initial={row} id={row.id} onDone={onClose} transform={transform} />
          {confirm ? (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" onClick={() => setConfirm(false)}>
                Batal
              </Button>
              <Button variant="danger" onClick={remove} loading={busy}>
                Ya, hapus
              </Button>
            </div>
          ) : (
            <Button variant="danger" className="w-full" onClick={() => setConfirm(true)}>
              🗑️ Hapus data ini
            </Button>
          )}
          <AuditTrail entity={entity} id={row.id} />
        </div>
      )}
    </Sheet>
  );
}

export function Row({ left, title, sub, right, rightSub, onClick, tone }: { left?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode; rightSub?: ReactNode; onClick?: () => void; tone?: string }) {
  return (
    <button onClick={onClick} className="glass flex w-full items-center gap-3 rounded-2xl p-3 text-left active:scale-[0.99]">
      {left && <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/5 text-xl">{left}</div>}
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{title}</div>
        {sub && <div className="truncate text-xs text-muted">{sub}</div>}
      </div>
      {(right || rightSub) && (
        <div className="shrink-0 text-right">
          <div className={cx("font-bold tabular-nums", tone)}>{right}</div>
          {rightSub && <div className="text-xs text-muted">{rightSub}</div>}
        </div>
      )}
    </button>
  );
}

export function MovementRow({ m, onClick }: { m: AnyRow; onClick?: () => void }) {
  return (
    <Row
      onClick={onClick}
      left={m.direction === "IN" ? "📥" : "📤"}
      title={
        <>
          {m.commodity?.name} <span className="text-muted">·</span> {num(m.sacks)} krg
        </>
      }
      sub={`${tgl(m.date)} · ${m.warehouse?.name ?? ""}${m.contact ? " · " + m.contact.name : ""}${m.photoUrl ? " · 🧾" : ""}`}
      right={kg(m.netKg)}
      tone={m.direction === "IN" ? "text-neon" : "text-gold"}
      rightSub={m.pricePerKg ? rupiah(m.pricePerKg) + "/kg" : "harga -"}
    />
  );
}

export function CashRow({ c, onClick }: { c: AnyRow; onClick?: () => void }) {
  const income = c.kind === "PEMASUKAN";
  return (
    <Row
      onClick={onClick}
      left={income ? "⬇️" : c.kind === "BIAYA" ? "🧰" : "⬆️"}
      title={c.category}
      sub={`${tgl(c.date)} · ${CASH_KIND_LABEL[c.kind]}${c.description ? " · " + c.description : ""}${c.contact ? " · " + c.contact.name : ""}`}
      right={(income ? "+" : "−") + rupiah(c.amount)}
      tone={income ? "text-neon" : "text-gold"}
      rightSub={c.paidBy !== KAS_GUDANG ? <Badge tone="warn">dibayar {c.paidBy}</Badge> : c.refId ? "otomatis" : undefined}
    />
  );
}

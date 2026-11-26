"use client";
import { useMemo, useState } from "react";
import { useApi } from "@/lib/client";
import { CONTACT_TYPES, CONTACT_TYPE_LABEL, kg, rupiah, waLink } from "@/lib/format";
import { Badge, Button, Card, Empty, PageTitle, Sheet } from "@/components/ui";
import { EntityForm, Input } from "@/components/form";
import { contactFields } from "@/components/fields";
import { CashRow, MovementRow, RecordSheet, type AnyRow } from "@/components/records";

const ICON: Record<string, string> = { PENGEPUL: "🧺", SUPPLIER: "🏭", PEMBELI: "🤝", SOPIR: "🚚", BURUH: "💪", LAINNYA: "👤" };

export default function KontakPage() {
  const { data: contacts } = useApi<AnyRow[]>("/api/data/contact");
  const [type, setType] = useState<string>("");
  const [q, setQ] = useState("");
  const [add, setAdd] = useState(false);
  const [sel, setSel] = useState<AnyRow | null>(null);
  const list = useMemo(
    () => (contacts ?? []).filter((c) => (!type || c.type === type) && (!q || (c.name + " " + (c.location ?? "")).toLowerCase().includes(q.toLowerCase()))),
    [contacts, type, q],
  );
  return (
    <div className="space-y-4">
      <PageTitle title="Kontak" sub="Pengepul, supplier, pembeli, sopir, buruh" right={<Button onClick={() => setAdd(true)}>＋ Tambah</Button>} />
      <Input placeholder="🔎 Cari nama / lokasi" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        {["", ...CONTACT_TYPES].map((t) => (
          <button
            key={t}
            onClick={() => setType(t)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${type === t ? "bg-neon text-[#06120a]" : "bg-white/5 text-muted"}`}
          >
            {t ? `${ICON[t]} ${CONTACT_TYPE_LABEL[t]}` : "Semua"}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {!list.length && <Empty icon="📇" title="Belum ada kontak" />}
        {list.map((c) => (
          <button key={c.id} onClick={() => setSel(c)} className="glass flex w-full items-center gap-3 rounded-2xl p-3 text-left">
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/5 text-xl">{ICON[c.type] ?? "👤"}</div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{c.name}</div>
              <div className="truncate text-xs text-muted">
                {CONTACT_TYPE_LABEL[c.type]} {c.location ? "· " + c.location : ""}
              </div>
            </div>
            {c.phone && (
              <a href={waLink(c.phone, `Halo ${c.name}, `)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="grid h-11 w-11 place-items-center rounded-xl bg-neon/15 text-xl">
                💬
              </a>
            )}
          </button>
        ))}
      </div>
      <Sheet open={add} onClose={() => setAdd(false)} title="Kontak baru">
        <EntityForm entity="contact" fields={contactFields} initial={{ type: type || "PENGEPUL" }} onDone={() => setAdd(false)} />
      </Sheet>
      <RecordSheet entity="contact" row={sel} fields={contactFields} title={sel?.name ?? ""} onClose={() => setSel(null)}>
        {sel && <ContactHistory id={sel.id} />}
      </RecordSheet>
    </div>
  );
}

function ContactHistory({ id }: { id: string }) {
  const { data: moves } = useApi<AnyRow[]>(`/api/data/movement?contactId=${id}&limit=50`);
  const { data: cash } = useApi<AnyRow[]>(`/api/data/cash?contactId=${id}&limit=50`);
  const { data: debts } = useApi<AnyRow[]>(`/api/data/debt?contactId=${id}`);
  const open = (debts ?? []).filter((d) => d.status !== "LUNAS");
  const totalKg = (moves ?? []).reduce((s, m) => s + m.netKg, 0);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Card className="p-2.5">
          <div className="text-[11px] text-muted">Transaksi</div>
          <div className="font-bold">{(moves?.length ?? 0) + (cash?.length ?? 0)}</div>
        </Card>
        <Card className="p-2.5">
          <div className="text-[11px] text-muted">Total barang</div>
          <div className="text-sm font-bold text-neon">{kg(totalKg)}</div>
        </Card>
        <Card className="p-2.5">
          <div className="text-[11px] text-muted">Utang/piutang</div>
          <div className="text-sm font-bold text-red-300">{rupiah(open.reduce((s, d) => s + d.remaining, 0), { short: true })}</div>
        </Card>
      </div>
      {open.map((d) => (
        <div key={d.id} className="flex justify-between rounded-2xl bg-white/5 px-3 py-2 text-sm">
          <span>
            <Badge tone="danger">{d.kind}</Badge> {d.description}
          </span>
          <b>{rupiah(d.remaining)}</b>
        </div>
      ))}
      <div className="text-xs font-bold uppercase tracking-wider text-muted">Riwayat transaksi</div>
      <div className="space-y-2">
        {moves?.slice(0, 15).map((m) => <MovementRow key={m.id} m={m} />)}
        {cash?.slice(0, 15).map((c) => <CashRow key={c.id} c={c} />)}
        {moves && cash && !moves.length && !cash.length && <div className="text-sm text-muted">Belum ada transaksi.</div>}
      </div>
    </div>
  );
}

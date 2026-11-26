"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { qs, useApi } from "@/lib/client";
import { kg, num } from "@/lib/format";
import { useApp } from "@/components/providers";
import { PageTitle, Segmented, Card, Skeleton } from "@/components/ui";
import { AIComposer } from "@/components/ai-composer";
import { EntityForm } from "@/components/form";
import { movementFields } from "@/components/fields";
import { MovementRow, RecordSheet, type AnyRow } from "@/components/records";

type Tab = "AI" | "IN" | "OUT" | "LIST";

function CatatInner() {
  const sp = useSearchParams();
  const { warehouseId } = useApp();
  const [tab, setTab] = useState<Tab>("AI");
  const [formKey, setFormKey] = useState(0);
  const [edit, setEdit] = useState<AnyRow | null>(null);
  const [filter, setFilter] = useState<"" | "IN" | "OUT">("");
  useEffect(() => {
    const d = sp.get("dir");
    if (d === "IN" || d === "OUT") setTab(d);
  }, [sp]);
  const { data: rows } = useApi<AnyRow[]>(tab === "LIST" ? "/api/data/movement" + qs({ warehouseId, direction: filter, limit: 300 }) : null);
  const initial = { warehouseId: sp.get("w") || warehouseId || "", commodityId: sp.get("c") || "", direction: tab };

  return (
    <div className="space-y-4">
      <PageTitle title="Catat Barang" sub="Masuk / keluar per karung + kg" />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "AI", label: "✨ AI" },
          { value: "IN", label: "📥 Masuk" },
          { value: "OUT", label: "📤 Keluar" },
          { value: "LIST", label: "📜 Daftar" },
        ]}
      />
      {tab === "AI" && (
        <Card>
          <AIComposer />
        </Card>
      )}
      {(tab === "IN" || tab === "OUT") && (
        <Card>
          <EntityForm
            key={tab + formKey}
            entity="movement"
            fields={movementFields(tab)}
            initial={initial}
            submitLabel={tab === "IN" ? "📥 Simpan barang masuk" : "📤 Simpan barang keluar"}
            transform={(v) => ({ ...v, direction: tab })}
            onDone={() => setFormKey((k) => k + 1)}
          />
        </Card>
      )}
      {tab === "LIST" && (
        <div className="space-y-2">
          <Segmented
            value={filter || "ALL"}
            onChange={(v) => setFilter(v === "ALL" ? "" : (v as "IN" | "OUT"))}
            options={[
              { value: "ALL", label: "Semua" },
              { value: "IN", label: "Masuk" },
              { value: "OUT", label: "Keluar" },
            ]}
          />
          {rows && (
            <div className="px-1 text-xs text-muted">
              {rows.length} catatan · {num(rows.reduce((s, r) => s + (r.direction === "IN" ? 1 : -1) * r.sacks, 0))} krg bersih ·{" "}
              {kg(rows.reduce((s, r) => s + (r.direction === "IN" ? 1 : -1) * r.netKg, 0))}
            </div>
          )}
          {!rows ? <Skeleton className="h-40" /> : rows.map((m) => <MovementRow key={m.id} m={m} onClick={() => setEdit(m)} />)}
        </div>
      )}
      <RecordSheet
        entity="movement"
        row={edit}
        fields={movementFields(edit?.direction ?? "IN")}
        title={edit?.direction === "OUT" ? "Edit barang keluar" : "Edit barang masuk"}
        onClose={() => setEdit(null)}
      />
    </div>
  );
}

export default function CatatPage() {
  return (
    <Suspense>
      <CatatInner />
    </Suspense>
  );
}

import "server-only";
import { prisma } from "./db";
import { schemas, type EntityName } from "./schemas";
import type { Prisma } from "@prisma/client";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Delegate = {
  findMany: (a: any) => Promise<any[]>;
  findUnique: (a: any) => Promise<any>;
  create: (a: any) => Promise<any>;
  update: (a: any) => Promise<any>;
};

const delegate = (tx: Prisma.TransactionClient | typeof prisma, e: EntityName): Delegate =>
  ({
    warehouse: tx.warehouse,
    commodity: tx.commodity,
    contact: tx.contact,
    movement: tx.stockMovement,
    cash: tx.cashEntry,
    debt: tx.debt,
    payment: tx.debtPayment,
    shipment: tx.shipment,
  })[e] as unknown as Delegate;

const INCLUDE: Partial<Record<EntityName, any>> = {
  movement: { warehouse: true, commodity: true, contact: true },
  cash: { warehouse: true, contact: true },
  debt: { contact: true, warehouse: true, payments: { where: { deletedAt: null }, orderBy: { date: "asc" } } },
  payment: { debt: { include: { contact: true } } },
  shipment: { warehouse: true, commodity: true, driver: true },
};

const HAS_DATE: EntityName[] = ["movement", "cash", "debt", "payment", "shipment"];
const HAS_WAREHOUSE: EntityName[] = ["movement", "cash", "debt", "shipment"];

/** Field yang TIDAK BOLEH berubah saat edit. */
const IMMUTABLE = ["id", "date", "createdAt", "updatedAt", "deletedAt"];

export type ListQuery = {
  warehouseId?: string | null;
  from?: string | null;
  to?: string | null;
  includeDeleted?: boolean;
  limit?: number;
  filter?: Record<string, string>;
};

export async function list(e: EntityName, q: ListQuery = {}) {
  const where: any = {};
  if (!q.includeDeleted) where.deletedAt = null;
  if (q.warehouseId && HAS_WAREHOUSE.includes(e)) where.warehouseId = q.warehouseId;
  if (HAS_DATE.includes(e) && (q.from || q.to)) {
    where.date = {};
    if (q.from) where.date.gte = new Date(q.from);
    if (q.to) where.date.lte = endOfDay(new Date(q.to));
  }
  for (const [k, v] of Object.entries(q.filter ?? {})) if (v) where[k] = v;
  const rows = await delegate(prisma, e).findMany({
    where,
    include: INCLUDE[e],
    orderBy: HAS_DATE.includes(e) ? [{ date: "desc" }, { createdAt: "desc" }] : { name: "asc" },
    take: q.limit ?? 500,
  });
  return e === "debt" ? rows.map(withDebtStatus) : rows;
}

export function withDebtStatus(d: any) {
  const paid = (d.payments ?? []).reduce((s: number, p: any) => s + p.amount, 0);
  const remaining = Math.max(0, d.amount - paid);
  return { ...d, paid, remaining, status: remaining <= 0.5 ? "LUNAS" : "BELUM_LUNAS" };
}

export async function create(e: EntityName, input: unknown, source = "manual", tx?: Prisma.TransactionClient) {
  const data = schemas[e].parse(input) as any;
  const run = async (t: Prisma.TransactionClient) => {
    const row = await delegate(t, e).create({ data });
    await t.auditLog.create({
      data: { entity: e, entityId: row.id, action: "CREATE", after: JSON.stringify(row), source },
    });
    return row;
  };
  return tx ? run(tx) : prisma.$transaction(run);
}

export async function update(e: EntityName, id: string, patch: Record<string, unknown>) {
  return prisma.$transaction(async (t) => {
    const before = await delegate(t, e).findUnique({ where: { id } });
    if (!before) throw new HttpError(404, "Data tidak ditemukan");
    if (before.deletedAt) throw new HttpError(409, "Data sudah dihapus. Pulihkan dulu sebelum mengedit.");
    const clean = { ...patch };
    for (const k of IMMUTABLE) delete clean[k];
    // validasi penuh dengan data lama + perubahan
    const merged = schemas[e].parse({ ...before, ...clean }) as any;
    for (const k of IMMUTABLE) delete merged[k]; // tanggal asli dijaga
    const after = await delegate(t, e).update({ where: { id }, data: merged });
    await t.auditLog.create({
      data: { entity: e, entityId: id, action: "UPDATE", before: JSON.stringify(before), after: JSON.stringify(after) },
    });
    return after;
  });
}

export async function softDelete(e: EntityName, id: string) {
  return prisma.$transaction(async (t) => {
    const before = await delegate(t, e).findUnique({ where: { id } });
    if (!before) throw new HttpError(404, "Data tidak ditemukan");
    if (before.deletedAt) return before;
    const after = await delegate(t, e).update({ where: { id }, data: { deletedAt: new Date() } });
    await t.auditLog.create({
      data: { entity: e, entityId: id, action: "DELETE", before: JSON.stringify(before), after: JSON.stringify(after) },
    });
    await cascadeLinkedCash(t, id, "DELETE");
    return after;
  });
}

export async function restore(e: EntityName, id: string) {
  return prisma.$transaction(async (t) => {
    const before = await delegate(t, e).findUnique({ where: { id } });
    if (!before) throw new HttpError(404, "Data tidak ditemukan");
    const after = await delegate(t, e).update({ where: { id }, data: { deletedAt: null } });
    await t.auditLog.create({
      data: { entity: e, entityId: id, action: "RESTORE", before: JSON.stringify(before), after: JSON.stringify(after) },
    });
    await cascadeLinkedCash(t, id, "RESTORE");
    return after;
  });
}

/** Entri kas otomatis (refId) ikut dihapus/dipulihkan bersama data asalnya. */
async function cascadeLinkedCash(t: Prisma.TransactionClient, refId: string, action: "DELETE" | "RESTORE") {
  const rows = await t.cashEntry.findMany({ where: { refId, deletedAt: action === "DELETE" ? null : { not: null } } });
  for (const r of rows) {
    const after = await t.cashEntry.update({
      where: { id: r.id },
      data: { deletedAt: action === "DELETE" ? new Date() : null },
    });
    await t.auditLog.create({
      data: { entity: "cash", entityId: r.id, action, before: JSON.stringify(r), after: JSON.stringify(after), source: "otomatis" },
    });
  }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const endOfDay = (d: Date) => {
  const x = new Date(d);
  x.setUTCHours(23, 59, 59, 999); // tanggal disimpan sebagai tengah malam UTC per hari
  return x;
};

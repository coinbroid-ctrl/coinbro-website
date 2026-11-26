import { z } from "zod";
import { parseNum } from "./format";

// Angka: terima "1.150", "5jt", 1150, dll.
const numReq = z.preprocess((v) => parseNum(v as string), z.number());
const numOpt = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : parseNum(v as string)),
  z.number().nullable().optional(),
);
const intReq = z.preprocess((v) => parseNum(v as string) ?? 0, z.number().int().min(0));
const str = z.preprocess((v) => (typeof v === "string" ? v.trim() : v), z.string().min(1));
const strOpt = z.preprocess(
  (v) => (v === "" || v === undefined ? null : typeof v === "string" ? v.trim() : v),
  z.string().nullable().optional(),
);
const idOpt = z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().nullable().optional());
const date = z.coerce.date();
const dateOpt = z.preprocess((v) => (v === "" || v === null || v === undefined ? null : v), z.coerce.date().nullable().optional());

export const schemas = {
  warehouse: z.object({ name: str, location: strOpt, lat: numOpt, lng: numOpt }),
  commodity: z.object({ name: str, color: z.string().optional() }),
  contact: z.object({
    name: str,
    type: z.enum(["PENGEPUL", "SUPPLIER", "PEMBELI", "SOPIR", "BURUH", "LAINNYA"]),
    phone: strOpt,
    location: strOpt,
    lat: numOpt,
    lng: numOpt,
    notes: strOpt,
  }),
  movement: z
    .object({
      date,
      direction: z.enum(["IN", "OUT"]),
      warehouseId: str,
      commodityId: str,
      sacks: intReq,
      grossKg: numReq,
      netKg: numOpt,
      moisture: numOpt,
      grade: strOpt,
      contactId: idOpt,
      pricePerKg: numOpt,
      photoUrl: strOpt,
      notes: strOpt,
    })
    .transform((v) => ({ ...v, netKg: v.netKg ?? v.grossKg })),
  cash: z.object({
    date,
    kind: z.enum(["PEMASUKAN", "PENGELUARAN", "BIAYA"]),
    category: str,
    amount: numReq,
    paidBy: z.preprocess((v) => (v ? v : "Kas Gudang"), z.string()),
    description: strOpt,
    warehouseId: idOpt,
    contactId: idOpt,
    photoUrl: strOpt,
    refId: idOpt,
  }),
  debt: z.object({
    date,
    kind: z.enum(["UTANG", "PIUTANG"]),
    contactId: str,
    warehouseId: idOpt,
    amount: numReq,
    description: strOpt,
    dueDate: dateOpt,
  }),
  payment: z.object({
    debtId: str,
    date,
    amount: numReq,
    paidBy: z.preprocess((v) => (v ? v : "Kas Gudang"), z.string()),
    note: strOpt,
  }),
  shipment: z.object({
    date,
    warehouseId: str,
    commodityId: idOpt,
    vehicle: z.preprocess((v) => (v ? v : "Truk"), z.string()),
    plate: strOpt,
    driverId: idOpt,
    destination: str,
    destLat: numOpt,
    destLng: numOpt,
    sacks: intReq,
    weightKg: numReq,
    status: z.enum(["DISIAPKAN", "DIMUAT", "DIJALAN", "SAMPAI", "BATAL"]),
    notes: strOpt,
  }),
} as const;

export type EntityName = keyof typeof schemas;
export const ENTITY_NAMES = Object.keys(schemas) as EntityName[];

export { ENTITY_LABEL } from "./format";

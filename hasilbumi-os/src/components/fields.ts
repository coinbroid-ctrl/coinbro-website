import type { FieldDef } from "./form";
import {
  CONTACT_TYPES,
  CONTACT_TYPE_LABEL,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  OUTCOME_CATEGORIES,
  SHIPMENT_STATUS,
  SHIPMENT_STATUS_LABEL,
} from "@/lib/format";

const opts = (a: readonly string[], label?: Record<string, string>) => a.map((x) => ({ value: x, label: label?.[x] ?? x }));

export const movementFields = (direction: "IN" | "OUT"): FieldDef[] => [
  { name: "date", label: "Tanggal", type: "date", required: true, half: true, lockOnEdit: true },
  { name: "warehouseId", label: "Gudang", type: "warehouse", required: true, half: true },
  { name: "commodityId", label: "Komoditas", type: "commodity", required: true },
  { name: "sacks", label: "Jumlah karung", type: "number", required: true, half: true, placeholder: "20" },
  { name: "grossKg", label: "Berat kotor (kg)", type: "kg", required: true, half: true, placeholder: "1.150" },
  { name: "netKg", label: "Berat bersih (kg)", type: "kg", half: true, placeholder: "kosong = sama", hint: "opsional" },
  { name: "moisture", label: "Kadar air (%)", type: "number", half: true, placeholder: "13", hint: "opsional" },
  { name: "grade", label: "Kualitas / grade", type: "text", half: true, placeholder: "A / Super" },
  { name: "pricePerKg", label: "Harga per kg", type: "money", half: true, placeholder: "boleh kosong" },
  {
    name: "contactId",
    label: direction === "IN" ? "Pengepul / supplier" : "Pembeli",
    type: "contact",
    contactTypes: direction === "IN" ? ["PENGEPUL", "SUPPLIER", "LAINNYA"] : ["PEMBELI", "LAINNYA"],
  },
  { name: "photoUrl", label: "Foto nota / timbangan", type: "photo" },
  { name: "notes", label: "Catatan", type: "textarea", placeholder: "mis. harga menyusul, karung basah…" },
];

export const cashFields = (kind: "PEMASUKAN" | "PENGELUARAN" | "BIAYA", payers: string[]): FieldDef[] => [
  { name: "date", label: "Tanggal", type: "date", required: true, half: true, lockOnEdit: true },
  { name: "warehouseId", label: "Gudang", type: "warehouse", half: true },
  {
    name: "category",
    label: "Kategori",
    type: "select",
    required: true,
    half: true,
    options: opts(kind === "BIAYA" ? EXPENSE_CATEGORIES : kind === "PEMASUKAN" ? INCOME_CATEGORIES : OUTCOME_CATEGORIES),
  },
  { name: "amount", label: "Nominal", type: "money", required: true, half: true, placeholder: "500rb / 5jt" },
  ...(kind !== "PEMASUKAN"
    ? [{ name: "paidBy", label: "Dibayar oleh", type: "select", required: true, options: opts(payers), hint: "selain Kas Gudang tidak mengurangi saldo" } as FieldDef]
    : []),
  { name: "contactId", label: "Kontak terkait", type: "contact" },
  { name: "description", label: "Keterangan", type: "textarea" },
  { name: "photoUrl", label: "Foto bukti", type: "photo" },
];

export const debtFields = (kind: "UTANG" | "PIUTANG"): FieldDef[] => [
  { name: "date", label: "Tanggal", type: "date", required: true, half: true, lockOnEdit: true },
  { name: "warehouseId", label: "Gudang", type: "warehouse", half: true },
  {
    name: "contactId",
    label: kind === "UTANG" ? "Utang ke (pengepul)" : "Piutang dari (pembeli)",
    type: "contact",
    required: true,
    contactTypes: kind === "UTANG" ? ["PENGEPUL", "SUPPLIER", "LAINNYA"] : ["PEMBELI", "LAINNYA"],
  },
  { name: "amount", label: "Total", type: "money", required: true, half: true },
  { name: "dueDate", label: "Jatuh tempo", type: "date", half: true },
  { name: "description", label: "Keterangan", type: "textarea" },
];

export const paymentFields = (payers: string[], kind: string): FieldDef[] => [
  { name: "date", label: "Tanggal bayar", type: "date", required: true, half: true, lockOnEdit: true },
  { name: "amount", label: "Nominal cicilan", type: "money", required: true, half: true },
  ...(kind === "UTANG" ? [{ name: "paidBy", label: "Dibayar oleh", type: "select", required: true, options: opts(payers) } as FieldDef] : []),
  { name: "note", label: "Catatan", type: "text" },
];

export const contactFields: FieldDef[] = [
  { name: "name", label: "Nama", type: "text", required: true },
  { name: "type", label: "Jenis", type: "select", required: true, half: true, options: opts(CONTACT_TYPES, CONTACT_TYPE_LABEL) },
  { name: "phone", label: "No. WhatsApp", type: "tel", half: true, placeholder: "08…" },
  { name: "location", label: "Lokasi", type: "text", placeholder: "mis. Parigi, Sulteng", hint: "dipakai di peta" },
  { name: "lat", label: "Latitude", type: "number", half: true, hint: "opsional" },
  { name: "lng", label: "Longitude", type: "number", half: true, hint: "opsional" },
  { name: "notes", label: "Catatan", type: "textarea" },
];

export const shipmentFields: FieldDef[] = [
  { name: "date", label: "Tanggal", type: "date", required: true, half: true, lockOnEdit: true },
  { name: "warehouseId", label: "Dari gudang", type: "warehouse", required: true, half: true },
  { name: "vehicle", label: "Kendaraan", type: "select", required: true, half: true, options: opts(["Truk", "Kontainer", "Pickup", "Kapal", "Lainnya"]) },
  { name: "plate", label: "No. polisi / kontainer", type: "text", half: true },
  { name: "driverId", label: "Sopir", type: "contact", contactTypes: ["SOPIR"] },
  { name: "destination", label: "Tujuan", type: "text", required: true, placeholder: "mis. Surabaya" },
  { name: "commodityId", label: "Komoditas", type: "commodity" },
  { name: "sacks", label: "Karung", type: "number", half: true },
  { name: "weightKg", label: "Berat (kg)", type: "kg", required: true, half: true },
  { name: "status", label: "Status", type: "select", required: true, options: opts(SHIPMENT_STATUS, SHIPMENT_STATUS_LABEL) },
  { name: "notes", label: "Catatan", type: "textarea" },
];

export const warehouseFields: FieldDef[] = [
  { name: "name", label: "Nama gudang", type: "text", required: true },
  { name: "location", label: "Lokasi", type: "text", placeholder: "mis. Palu, Sulawesi Tengah" },
  { name: "lat", label: "Latitude", type: "number", half: true },
  { name: "lng", label: "Longitude", type: "number", half: true },
];

export const commodityFields: FieldDef[] = [
  { name: "name", label: "Nama komoditas", type: "text", required: true, placeholder: "mis. Kopra, Pala, Kakao" },
  { name: "color", label: "Warna di 3D (hex)", type: "text", placeholder: "#C8A24A" },
];

// Data awal. `npm run db:seed` = gudang & komoditas saja. `npm run db:seed -- demo` = plus data contoh.
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const demo = process.argv.includes("demo");

const day = (offset: number) => {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - offset));
};

async function main() {
  if (await prisma.warehouse.count()) {
    console.log("Database sudah berisi data — seed dilewati.");
    return;
  }
  const [sulteng, mantri, atambua] = await Promise.all([
    prisma.warehouse.create({ data: { name: "Gudang Sulawesi Tengah", location: "Palu, Sulawesi Tengah", lat: -0.8917, lng: 119.8707 } }),
    prisma.warehouse.create({ data: { name: "Gudang Pak Mantri", location: "Parigi Moutong, Sulawesi Tengah", lat: -0.8213, lng: 120.1729 } }),
    prisma.warehouse.create({ data: { name: "Gudang Atambuah", location: "Atambua, NTT", lat: -9.1061, lng: 124.8925 } }),
  ]);
  const [cengkeh, menteG, menteK] = await Promise.all([
    prisma.commodity.create({ data: { name: "Cengkeh", color: "#C8A24A" } }),
    prisma.commodity.create({ data: { name: "Mente Gelondong", color: "#9BE15D" } }),
    prisma.commodity.create({ data: { name: "Mente Kupas", color: "#F3E2B3" } }),
  ]);
  await prisma.setting.createMany({
    data: [
      { key: "bossName", value: "Bos" },
      { key: "payers", value: "Kas Gudang,Bos,Cici" },
    ],
  });
  if (!demo) return console.log("Seed dasar selesai.");

  const c = async (name: string, type: string, location: string, phone?: string) =>
    prisma.contact.create({ data: { name, type, location, phone } });
  const udin = await c("Pak Udin", "PENGEPUL", "Parigi", "081234567801");
  const rahman = await c("Pak Rahman", "PENGEPUL", "Donggala", "081234567802");
  const yosef = await c("Om Yosef", "PENGEPUL", "Atambua", "081234567803");
  const surabaya = await c("CV Rempah Surabaya", "PEMBELI", "Surabaya", "081234567804");
  const kudus = await c("PT Kretek Kudus", "PEMBELI", "Kudus", "081234567805");
  const andi = await c("Andi (sopir)", "SOPIR", "Palu", "081234567806");
  await c("Jumadi", "BURUH", "Palu");

  const mv = (o: Record<string, unknown>) => prisma.stockMovement.create({ data: o as never });
  const rows: Record<string, unknown>[] = [];
  for (let i = 28; i >= 1; i -= 3) {
    rows.push({ date: day(i), direction: "IN", warehouseId: sulteng.id, commodityId: cengkeh.id, sacks: 18 + (i % 5), grossKg: (18 + (i % 5)) * 58, netKg: (18 + (i % 5)) * 57, moisture: 13, grade: "A", contactId: i % 2 ? udin.id : rahman.id, pricePerKg: 115000 + (i % 4) * 1000 });
    rows.push({ date: day(i), direction: "IN", warehouseId: mantri.id, commodityId: menteG.id, sacks: 30, grossKg: 2400, netKg: 2370, contactId: rahman.id, pricePerKg: 21000 });
    rows.push({ date: day(i), direction: "IN", warehouseId: atambua.id, commodityId: menteG.id, sacks: 22, grossKg: 1780, netKg: 1760, contactId: yosef.id, pricePerKg: 20500 });
  }
  rows.push({ date: day(10), direction: "OUT", warehouseId: sulteng.id, commodityId: cengkeh.id, sacks: 60, grossKg: 3420, netKg: 3420, contactId: kudus.id, pricePerKg: 128000 });
  rows.push({ date: day(5), direction: "OUT", warehouseId: mantri.id, commodityId: menteG.id, sacks: 90, grossKg: 7110, netKg: 7110, contactId: surabaya.id, pricePerKg: 24500 });
  rows.push({ date: day(2), direction: "IN", warehouseId: mantri.id, commodityId: menteK.id, sacks: 12, grossKg: 600, netKg: 590, contactId: rahman.id, pricePerKg: 95000 });
  rows.push({ date: day(0), direction: "IN", warehouseId: sulteng.id, commodityId: cengkeh.id, sacks: 20, grossKg: 1150, netKg: 1150, contactId: udin.id, notes: "Harga menyusul" });
  for (const r of rows) await mv(r);

  const cash = (o: Record<string, unknown>) => prisma.cashEntry.create({ data: o as never });
  await cash({ date: day(25), kind: "PEMASUKAN", category: "Setoran Bos", amount: 250_000_000, warehouseId: sulteng.id, description: "Modal pembelian" });
  await cash({ date: day(10), kind: "PEMASUKAN", category: "Penjualan", amount: 300_000_000, warehouseId: sulteng.id, contactId: kudus.id });
  await cash({ date: day(20), kind: "PENGELUARAN", category: "Pembelian Barang", amount: 120_000_000, warehouseId: sulteng.id, contactId: udin.id });
  await cash({ date: day(0), kind: "PENGELUARAN", category: "Pembelian Barang", amount: 5_000_000, warehouseId: sulteng.id, contactId: udin.id, description: "Bayar dulu, harga menyusul" });
  for (let i = 6; i >= 0; i--) {
    await cash({ date: day(i), kind: "BIAYA", category: "Upah Buruh", amount: 450_000, warehouseId: sulteng.id });
    await cash({ date: day(i), kind: "BIAYA", category: "Makan", amount: 150_000, warehouseId: sulteng.id, paidBy: i % 3 === 0 ? "Cici" : "Kas Gudang" });
  }
  await cash({ date: day(1), kind: "BIAYA", category: "Transport", amount: 3_500_000, warehouseId: sulteng.id, paidBy: "Bos", description: "Truk ke pelabuhan Pantoloan" });
  await cash({ date: day(12), kind: "BIAYA", category: "Transport", amount: 900_000, warehouseId: sulteng.id });

  const u1 = await prisma.debt.create({ data: { date: day(14), kind: "UTANG", contactId: rahman.id, warehouseId: mantri.id, amount: 45_000_000, description: "Sisa pembayaran mente gelondong" } });
  await prisma.debtPayment.create({ data: { debtId: u1.id, date: day(7), amount: 15_000_000 } });
  await prisma.debt.create({ data: { date: day(5), kind: "PIUTANG", contactId: surabaya.id, warehouseId: mantri.id, amount: 74_195_000, description: "Penjualan 90 karung mente", dueDate: day(-10) } });

  await prisma.shipment.create({ data: { date: day(5), warehouseId: mantri.id, commodityId: menteG.id, vehicle: "Kontainer", plate: "TEMU 123456-7", driverId: andi.id, destination: "Surabaya", sacks: 90, weightKg: 7110, status: "DIJALAN" } });
  await prisma.shipment.create({ data: { date: day(10), warehouseId: sulteng.id, commodityId: cengkeh.id, vehicle: "Truk", plate: "DN 8812 AB", driverId: andi.id, destination: "Kudus", sacks: 60, weightKg: 3420, status: "SAMPAI" } });
  console.log("Seed demo selesai.");
}

main().finally(() => prisma.$disconnect());

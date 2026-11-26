import { handle, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { getStock, getCashBalance, getOpenDebts, periodRange } from "@/lib/analytics";

export const GET = handle(async (req: Request) => {
  const warehouseId = new URL(req.url).searchParams.get("warehouseId");
  const today = periodRange("harian");
  const w = warehouseId ? { warehouseId } : {};
  const [stock, balance, debts, todayMoves, todayCost, recent, shipActive] = await Promise.all([
    getStock({ warehouseId }),
    getCashBalance({ warehouseId }),
    getOpenDebts(warehouseId),
    prisma.stockMovement.findMany({ where: { deletedAt: null, date: { gte: today.from, lte: today.to }, ...w } }),
    prisma.cashEntry.aggregate({
      where: { deletedAt: null, kind: "BIAYA", date: { gte: today.from, lte: today.to }, ...w },
      _sum: { amount: true },
    }),
    prisma.stockMovement.findMany({
      where: { deletedAt: null, ...w },
      include: { commodity: true, warehouse: true, contact: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 6,
    }),
    prisma.shipment.count({ where: { deletedAt: null, status: { in: ["DISIAPKAN", "DIMUAT", "DIJALAN"] }, ...w } }),
  ]);
  return ok({
    stock,
    balance,
    utang: debts.utang,
    piutang: debts.piutang,
    openDebtCount: debts.open.length,
    today: {
      inKg: todayMoves.filter((m) => m.direction === "IN").reduce((s, m) => s + m.netKg, 0),
      outKg: todayMoves.filter((m) => m.direction === "OUT").reduce((s, m) => s + m.netKg, 0),
      inSacks: todayMoves.filter((m) => m.direction === "IN").reduce((s, m) => s + m.sacks, 0),
      biaya: todayCost._sum.amount ?? 0,
    },
    recent,
    shipActive,
  });
});

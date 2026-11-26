import "server-only";
import { buildRecap, periodRange, type Period } from "./analytics";

export const PERIOD_LABEL: Record<string, string> = { harian: "Harian", mingguan: "Mingguan", bulanan: "Bulanan", custom: "Periode" };

export async function recapFromQuery(u: URLSearchParams) {
  const period = (u.get("period") || "harian") as Period;
  const ref = u.get("ref") ? new Date(u.get("ref")!) : new Date();
  const range = periodRange(period, ref, u.get("from") && u.get("to") ? { from: u.get("from")!, to: u.get("to")! } : undefined);
  const recap = await buildRecap({ ...range, warehouseId: u.get("warehouseId") });
  return { recap, label: PERIOD_LABEL[period] ?? "Periode" };
}

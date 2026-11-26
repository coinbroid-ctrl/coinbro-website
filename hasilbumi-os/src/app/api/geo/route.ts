import { handle, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { guessCoords, type GeoPoint } from "@/lib/geo";

/** Titik untuk peta/globe: gudang, supplier/pengepul, pembeli, dan tujuan pengiriman. */
export const GET = handle(async () => {
  const [ws, cs, ss] = await Promise.all([
    prisma.warehouse.findMany({ where: { deletedAt: null } }),
    prisma.contact.findMany({ where: { deletedAt: null, type: { in: ["PENGEPUL", "SUPPLIER", "PEMBELI"] } } }),
    prisma.shipment.findMany({ where: { deletedAt: null }, include: { warehouse: true }, orderBy: { date: "desc" }, take: 40 }),
  ]);
  const pt = (lat: number | null, lng: number | null, text: string | null) =>
    lat !== null && lng !== null ? ([lat, lng] as [number, number]) : guessCoords(text);
  const points: GeoPoint[] = [];
  for (const w of ws) {
    const c = pt(w.lat, w.lng, `${w.name} ${w.location ?? ""}`);
    if (c) points.push({ id: w.id, name: w.name, kind: "gudang", lat: c[0], lng: c[1], sub: w.location ?? undefined });
  }
  for (const k of cs) {
    const c = pt(k.lat, k.lng, k.location);
    if (c) points.push({ id: k.id, name: k.name, kind: k.type === "PEMBELI" ? "pembeli" : "supplier", lat: c[0], lng: c[1], sub: k.location ?? undefined });
  }
  const arcs: { from: [number, number]; to: [number, number]; label: string; status: string }[] = [];
  for (const s of ss) {
    const to = pt(s.destLat, s.destLng, s.destination);
    const from = pt(s.warehouse.lat, s.warehouse.lng, `${s.warehouse.name} ${s.warehouse.location ?? ""}`);
    if (to) {
      points.push({ id: s.id, name: s.destination, kind: "tujuan", lat: to[0], lng: to[1], sub: `${s.vehicle} ${s.plate ?? ""}` });
      if (from) arcs.push({ from, to, label: `${s.warehouse.name} → ${s.destination}`, status: s.status });
    }
  }
  return ok({ points, arcs });
});

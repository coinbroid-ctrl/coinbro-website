import { handle, ok } from "@/lib/api";
import { prisma } from "@/lib/db";

export const GET = handle(async (req: Request) => {
  const u = new URL(req.url).searchParams;
  const where: Record<string, string> = {};
  if (u.get("entity")) where.entity = u.get("entity")!;
  if (u.get("entityId")) where.entityId = u.get("entityId")!;
  if (u.get("action")) where.action = u.get("action")!;
  return ok(await prisma.auditLog.findMany({ where, orderBy: { at: "desc" }, take: Number(u.get("limit") || 200) }));
});

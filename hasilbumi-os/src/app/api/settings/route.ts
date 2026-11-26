import { z } from "zod";
import { handle, ok } from "@/lib/api";
import { prisma } from "@/lib/db";

const KEYS = ["bossPhone", "bossName", "ownerName", "payers"] as const;

export const GET = handle(async () => {
  const rows = await prisma.setting.findMany();
  return ok(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

export const PUT = handle(async (req: Request) => {
  const body = z.record(z.string(), z.string().max(500)).parse(await req.json());
  for (const [key, value] of Object.entries(body)) {
    if (!(KEYS as readonly string[]).includes(key)) continue;
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
  return ok({ ok: true });
});

import { handle, ok } from "@/lib/api";
import { recapToWhatsApp } from "@/lib/analytics";
import { recapFromQuery } from "@/lib/recap-query";
import { prisma } from "@/lib/db";

export const GET = handle(async (req: Request) => {
  const { recap, label } = await recapFromQuery(new URL(req.url).searchParams);
  const boss = await prisma.setting.findUnique({ where: { key: "bossPhone" } });
  return ok({ recap, label, waText: recapToWhatsApp(recap, label), bossPhone: boss?.value ?? "" });
});

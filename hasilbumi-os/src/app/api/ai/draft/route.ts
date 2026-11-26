import { z } from "zod";
import { handle, ok } from "@/lib/api";
import { draftFromInput } from "@/lib/ai";
import { resolveDraft } from "@/lib/draft";
import { prisma } from "@/lib/db";

export const maxDuration = 60;

const Body = z.object({
  text: z.string().max(4000).optional(),
  image: z
    .object({ data: z.string().max(8_000_000), mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]) })
    .optional(),
  photoUrl: z.string().nullable().optional(),
  warehouseId: z.string().nullable().optional(),
});

/** Teks sehari-hari / foto nota → draf transaksi (BELUM disimpan). */
export const POST = handle(async (req: Request) => {
  const b = Body.parse(await req.json());
  if (!b.text?.trim() && !b.image) return ok({ error: "Isi kalimat atau foto dulu" }, { status: 400 });
  const w = b.warehouseId ? await prisma.warehouse.findUnique({ where: { id: b.warehouseId } }) : null;
  const draft = await draftFromInput({ text: b.text, image: b.image, warehouseHint: w?.name });
  return ok(await resolveDraft(draft, b.warehouseId ?? null, b.photoUrl));
});

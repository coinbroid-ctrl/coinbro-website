import { handle, ok, fail } from "@/lib/api";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Simpan foto nota ke database (aman untuk hosting online). */
export const POST = handle(async (req: Request) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "File tidak ada");
  if (!TYPES.has(file.type)) return fail(400, "Hanya foto JPG/PNG/WEBP");
  if (file.size > 4 * 1024 * 1024) return fail(400, "Foto maksimal 4 MB");
  const row = await prisma.photo.create({ data: { mime: file.type, data: Buffer.from(await file.arrayBuffer()) } });
  return ok({ url: `/api/upload/${row.id}` }, { status: 201 });
});

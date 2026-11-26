import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { handle, ok, fail } from "@/lib/api";

export const runtime = "nodejs";
const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const POST = handle(async (req: Request) => {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "File tidak ada");
  const ext = TYPES[file.type];
  if (!ext) return fail(400, "Hanya foto JPG/PNG/WEBP");
  if (file.size > 6 * 1024 * 1024) return fail(400, "Foto maksimal 6 MB");
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return ok({ url: `/api/upload/${name}` }, { status: 201 });
});

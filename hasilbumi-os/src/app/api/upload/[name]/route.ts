import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
const DIR = path.join(process.cwd(), "data", "uploads");
const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[\w-]+\.(jpg|png|webp)$/.test(name)) return new Response("Not found", { status: 404 });
  try {
    const buf = await readFile(path.join(DIR, name));
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": MIME[name.split(".").pop()!], "Cache-Control": "private, max-age=31536000, immutable" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

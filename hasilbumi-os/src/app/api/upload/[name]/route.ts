import { prisma } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[a-z0-9]{10,40}$/.test(name)) return new Response("Not found", { status: 404 });
  const p = await prisma.photo.findUnique({ where: { id: name } });
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(p.data), {
    headers: { "Content-Type": p.mime, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}

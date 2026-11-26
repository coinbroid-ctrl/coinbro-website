import { handle, ok, entityOf } from "@/lib/api";
import { update, softDelete } from "@/lib/crud";

type Ctx = { params: Promise<{ entity: string; id: string }> };

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const p = await params;
  return ok(await update(entityOf(p.entity), p.id, await req.json()));
});

export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const p = await params;
  return ok(await softDelete(entityOf(p.entity), p.id));
});

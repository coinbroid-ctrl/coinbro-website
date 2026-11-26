import { handle, ok, entityOf } from "@/lib/api";
import { restore } from "@/lib/crud";

type Ctx = { params: Promise<{ entity: string; id: string }> };

export const POST = handle(async (_req: Request, { params }: Ctx) => {
  const p = await params;
  return ok(await restore(entityOf(p.entity), p.id));
});

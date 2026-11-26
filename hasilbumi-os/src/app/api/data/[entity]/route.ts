import { handle, ok, entityOf } from "@/lib/api";
import { list, create } from "@/lib/crud";

type Ctx = { params: Promise<{ entity: string }> };

export const GET = handle(async (req: Request, { params }: Ctx) => {
  const e = entityOf((await params).entity);
  const u = new URL(req.url).searchParams;
  const filter: Record<string, string> = {};
  for (const k of ["kind", "direction", "type", "contactId", "commodityId", "status", "debtId", "category"]) {
    const v = u.get(k);
    if (v) filter[k] = v;
  }
  return ok(
    await list(e, {
      warehouseId: u.get("warehouseId"),
      from: u.get("from"),
      to: u.get("to"),
      includeDeleted: u.get("deleted") === "1",
      limit: u.get("limit") ? Number(u.get("limit")) : undefined,
      filter,
    }),
  );
});

export const POST = handle(async (req: Request, { params }: Ctx) => {
  const e = entityOf((await params).entity);
  return ok(await create(e, await req.json()), { status: 201 });
});

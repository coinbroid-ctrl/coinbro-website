import { handle, ok } from "@/lib/api";
import { prisma } from "@/lib/db";
import { create, HttpError } from "@/lib/crud";
import { schemas } from "@/lib/schemas";
import { KAS_GUDANG } from "@/lib/format";

/** Catat cicilan. Bila lewat Kas Gudang, otomatis dibuat entri kas yang tertaut (refId = id cicilan). */
export const POST = handle(async (req: Request) => {
  const body = schemas.payment.parse(await req.json());
  const debt = await prisma.debt.findUnique({ where: { id: body.debtId }, include: { contact: true } });
  if (!debt || debt.deletedAt) throw new HttpError(404, "Utang/piutang tidak ditemukan");
  return ok(
    await prisma.$transaction(async (tx) => {
      const pay = await create("payment", body, "manual", tx);
      if (body.paidBy === KAS_GUDANG || debt.kind === "PIUTANG") {
        await create(
          "cash",
          {
            date: body.date,
            kind: debt.kind === "UTANG" ? "PENGELUARAN" : "PEMASUKAN",
            category: debt.kind === "UTANG" ? "Bayar Utang" : "Pelunasan Piutang",
            amount: body.amount,
            paidBy: debt.kind === "UTANG" ? body.paidBy : KAS_GUDANG,
            description: `Cicilan ${debt.kind === "UTANG" ? "utang ke" : "piutang dari"} ${debt.contact.name}${body.note ? " — " + body.note : ""}`,
            warehouseId: debt.warehouseId,
            contactId: debt.contactId,
            refId: pay.id,
          },
          "otomatis",
          tx,
        );
      }
      return pay;
    }),
    { status: 201 },
  );
});

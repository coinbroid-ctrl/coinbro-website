import { handle, ok } from "@/lib/api";
import { commitDraft, type ResolvedDraft } from "@/lib/draft";

/** Simpan draf setelah dicek & dikonfirmasi pengguna. */
export const POST = handle(async (req: Request) => {
  const d = (await req.json()) as ResolvedDraft;
  return ok(await commitDraft({ ringkasan: "", peringatan: [], movements: d.movements ?? [], cash: d.cash ?? [], debts: d.debts ?? [] }), {
    status: 201,
  });
});

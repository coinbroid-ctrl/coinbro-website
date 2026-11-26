import { handle, ok } from "@/lib/api";
import { recapFromQuery } from "@/lib/recap-query";
import { recapToWhatsApp } from "@/lib/analytics";
import { summarizeRecap } from "@/lib/ai";

export const POST = handle(async (req: Request) => {
  const { recap, label } = await recapFromQuery(new URL(req.url).searchParams);
  const summary = await summarizeRecap(recap, label);
  return ok({ summary, waText: recapToWhatsApp(recap, label, summary) });
});

import { z } from "zod";
import { handle, ok } from "@/lib/api";
import { askData } from "@/lib/ai";

export const maxDuration = 60;

const Body = z.object({
  question: z.string().min(1).max(2000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).max(20).default([]),
  warehouseId: z.string().nullable().optional(),
});

export const POST = handle(async (req: Request) => {
  const b = Body.parse(await req.json());
  return ok({ answer: await askData(b.question, b.history, b.warehouseId) });
});

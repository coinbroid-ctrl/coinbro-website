import { ok } from "@/lib/api";
import { aiEnabled } from "@/lib/ai";

export const GET = async () => ok({ enabled: aiEnabled(), model: process.env.AI_MODEL || "claude-sonnet-5-5" });

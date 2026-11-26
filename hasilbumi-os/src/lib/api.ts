import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "./crud";
import { AIError } from "./ai";
import { ENTITY_NAMES, type EntityName } from "./schemas";

export const ok = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);
export const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

export function handle<A extends unknown[]>(fn: (...a: A) => Promise<Response>) {
  return async (...a: A) => {
    try {
      return await fn(...a);
    } catch (e) {
      if (e instanceof ZodError)
        return fail(400, "Data belum lengkap: " + e.issues.map((i) => `${i.path.join(".") || "data"} ${i.message}`).join("; "));
      if (e instanceof HttpError) return fail(e.status, e.message);
      if (e instanceof AIError) return fail(502, e.message);
      console.error(e);
      return fail(500, e instanceof Error ? e.message : "Terjadi kesalahan server");
    }
  };
}

export function entityOf(name: string): EntityName {
  if (!(ENTITY_NAMES as string[]).includes(name)) throw new HttpError(404, "Jenis data tidak dikenal: " + name);
  return name as EntityName;
}

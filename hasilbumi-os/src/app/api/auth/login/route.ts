import { NextResponse } from "next/server";
import { makeToken, SESSION_COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  const { pin } = (await req.json().catch(() => ({}))) as { pin?: string };
  const expected = process.env.APP_PIN;
  if (expected && pin !== expected) {
    await new Promise((r) => setTimeout(r, 800)); // perlambat tebak-tebakan PIN
    return NextResponse.json({ error: "PIN salah" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await makeToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 86400,
  });
  return res;
}

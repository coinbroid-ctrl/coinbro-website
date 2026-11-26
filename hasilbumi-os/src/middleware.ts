import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/lib/auth";

export async function middleware(req: NextRequest) {
  if (!process.env.APP_PIN) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/masuk") || pathname.startsWith("/api/auth")) return NextResponse.next();
  if (await verifyToken(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Belum masuk" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/masuk";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon|icon|manifest|.*\\.(?:png|svg|ico|webmanifest)$).*)"],
};

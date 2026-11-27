// Sesi PIN sederhana. Cookie ditandatangani HMAC-SHA256 (Web Crypto → jalan di middleware & server).
export const SESSION_COOKIE = "hb_session";
const enc = new TextEncoder();

async function hmac(data: string) {
  // Tanpa SESSION_SECRET, pakai DATABASE_URL (berisi password DB, rahasia di server).
  const secret = process.env.SESSION_SECRET || process.env.DATABASE_URL || "dev-secret-ganti-saya";
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function makeToken(days = 30) {
  const exp = Date.now() + days * 864e5;
  return `${exp}.${await hmac(String(exp))}`;
}

export async function verifyToken(token: string | undefined | null) {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return (await hmac(exp)) === sig;
}

export const pinRequired = () => Boolean(process.env.APP_PIN);

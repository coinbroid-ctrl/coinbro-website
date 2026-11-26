"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button } from "@/components/ui";

export default function MasukPage() {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await api("/api/auth/login", { method: "POST", json: { pin } });
      window.location.href = "/";
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <form onSubmit={submit} className="glass w-full max-w-sm space-y-5 rounded-[32px] p-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-neon to-gold text-3xl neon-ring">🌿</div>
        <div>
          <h1 className="text-2xl font-extrabold">
            HasilBumi <span className="neon-text">OS</span>
          </h1>
          <p className="text-sm text-muted">Masukkan PIN gudang</p>
        </div>
        <input
          autoFocus
          inputMode="numeric"
          type="password"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          className="h-16 w-full rounded-2xl border border-white/10 bg-black/40 text-center text-3xl tracking-[0.5em] outline-none focus:border-neon"
        />
        {err && <div className="text-sm text-red-300">{err}</div>}
        <Button size="lg" className="w-full" loading={busy}>
          Masuk
        </Button>
      </form>
    </div>
  );
}

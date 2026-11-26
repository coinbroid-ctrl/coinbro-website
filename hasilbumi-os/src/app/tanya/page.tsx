"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { api } from "@/lib/client";
import { useApp } from "@/components/providers";
import { Button, PageTitle, cx } from "@/components/ui";

type Msg = { role: "user" | "assistant"; content: string };
const SUGGEST = [
  "Stok cengkeh di Gudang Sulteng berapa?",
  "Siapa yang masih utang?",
  "Biaya minggu ini paling besar apa?",
  "Berapa total mente gelondong masuk bulan ini?",
  "Ada yang janggal minggu ini?",
];

export default function TanyaPage() {
  const { warehouseId, toast } = useApp();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [msgs, busy]);

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    const history = msgs;
    setMsgs((m) => [...m, { role: "user", content: question }]);
    setQ("");
    setBusy(true);
    try {
      const r = await api<{ answer: string }>("/api/ai/ask", { method: "POST", json: { question, history, warehouseId } });
      setMsgs((m) => [...m, { role: "assistant", content: r.answer }]);
    } catch (e) {
      toast((e as Error).message, "err");
      setMsgs((m) => m.slice(0, -1));
      setQ(question);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[70dvh] flex-col">
      <PageTitle title="Tanya Data" sub="AI menjawab dari catatan gudang Anda" />
      <div className="flex-1 space-y-3">
        {!msgs.length && (
          <div className="space-y-2">
            {SUGGEST.map((s) => (
              <button key={s} onClick={() => ask(s)} className="glass block w-full rounded-2xl px-4 py-3 text-left text-sm">
                💬 {s}
              </button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={cx(
              "max-w-[88%] whitespace-pre-wrap rounded-3xl px-4 py-3 text-[15px] leading-relaxed",
              m.role === "user" ? "ml-auto bg-neon text-[#06120a]" : "glass",
            )}
          >
            {m.content.replace(/\*\*(.+?)\*\*/g, "$1")}
          </motion.div>
        ))}
        {busy && <div className="glass w-24 animate-pulse rounded-3xl px-4 py-3 text-center">• • •</div>}
        <div ref={end} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="glass-strong sticky bottom-20 mt-4 flex gap-2 rounded-3xl p-2"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tanya apa saja soal stok, kas, utang…"
          className="h-12 flex-1 rounded-2xl bg-transparent px-3 outline-none"
        />
        <Button type="submit" loading={busy} disabled={!q.trim()}>
          Kirim
        </Button>
      </form>
    </div>
  );
}

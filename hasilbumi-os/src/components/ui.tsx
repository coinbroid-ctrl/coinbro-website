"use client";
import { animate, AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes } from "react";
import { useApp } from "./providers";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cx("glass rounded-3xl p-4", onClick && "cursor-pointer active:scale-[0.99]", className)}>
      {children}
    </div>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "gold" | "ghost" | "danger" | "outline";
  size?: "md" | "lg" | "sm";
  loading?: boolean;
};
export function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.97] disabled:opacity-50",
        size === "lg" && "h-14 px-6 text-base",
        size === "md" && "h-12 px-5 text-[15px]",
        size === "sm" && "h-9 px-3 text-sm",
        variant === "primary" && "bg-gradient-to-r from-neon to-neon-2 text-[#06120a] shadow-[0_0_24px_-6px_rgba(155,225,93,.7)]",
        variant === "gold" && "bg-gradient-to-r from-gold to-gold-2 text-[#1a1204] shadow-[0_0_24px_-6px_rgba(232,193,90,.7)]",
        variant === "ghost" && "bg-white/5 text-white hover:bg-white/10",
        variant === "outline" && "border border-neon/40 text-neon",
        variant === "danger" && "bg-danger/15 text-red-300 border border-danger/30",
        className,
      )}
    >
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

/** Angka beranimasi (dimatikan di Mode Ringan). */
export function AnimatedNumber({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(0);
  const { lite } = useApp();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (lite) {
      el.textContent = format(value);
      prev.current = value;
      return;
    }
    const c = animate(prev.current, value, {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (el.textContent = format(v)),
    });
    prev.current = value;
    return () => c.stop();
  }, [value, format, lite]);
  return <span ref={ref} className={cx("tabular-nums", className)}>{format(value)}</span>;
}

export function Stat({ label, children, tone = "neon", sub }: { label: string; children: ReactNode; tone?: "neon" | "gold" | "danger" | "white"; sub?: ReactNode }) {
  return (
    <Card className="p-3.5">
      <div className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</div>
      <div
        className={cx(
          "mt-1 text-xl font-bold leading-tight",
          tone === "neon" && "text-neon",
          tone === "gold" && "text-gold",
          tone === "danger" && "text-red-300",
          tone === "white" && "text-white",
        )}
      >
        {children}
      </div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </Card>
  );
}

export function Badge({ children, tone = "neon" }: { children: ReactNode; tone?: "neon" | "gold" | "danger" | "muted" | "warn" }) {
  return (
    <span
      className={cx(
        "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold",
        tone === "neon" && "bg-neon/15 text-neon",
        tone === "gold" && "bg-gold/15 text-gold",
        tone === "danger" && "bg-danger/15 text-red-300",
        tone === "warn" && "bg-warn/15 text-warn",
        tone === "muted" && "bg-white/10 text-muted",
      )}
    >
      {children}
    </span>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cx("glass flex gap-1 rounded-2xl p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            "relative h-10 flex-1 rounded-xl px-2 text-sm font-semibold transition",
            value === o.value ? "text-[#06120a]" : "text-muted",
          )}
        >
          {value === o.value && (
            <motion.span layoutId={`seg-${options.map((x) => x.value).join()}`} className="absolute inset-0 rounded-xl bg-neon" />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Lembar bawah (bottom sheet) — nyaman untuk satu tangan. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", k);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/60" onClick={onClose} />
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className="glass-strong relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] px-4 pb-8 pt-3"
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/20" />
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{title}</h2>
              <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full bg-white/5 text-xl" aria-label="Tutup">
                ×
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Empty({ icon = "🌾", title, children }: { icon?: string; title: string; children?: ReactNode }) {
  return (
    <div className="glass rounded-3xl px-6 py-10 text-center">
      <div className="text-4xl">{icon}</div>
      <div className="mt-2 font-semibold">{title}</div>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function PageTitle({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {sub && <div className="text-sm text-muted">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-2xl bg-white/5", className)} />;
}

export function Fab({ onClick, children, label }: { onClick: () => void; children: ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="fixed bottom-24 right-4 z-40 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-neon to-gold text-2xl text-[#06120a] shadow-[0_0_30px_-4px_rgba(155,225,93,.8)] active:scale-95"
    >
      {children}
    </button>
  );
}

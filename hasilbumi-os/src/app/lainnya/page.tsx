import Link from "next/link";

const ITEMS = [
  { href: "/utang", icon: "🧾", title: "Utang & Piutang", sub: "Cicilan & status lunas" },
  { href: "/kontak", icon: "📇", title: "Kontak", sub: "Pengepul, pembeli, sopir, buruh" },
  { href: "/kirim", icon: "🚚", title: "Pengiriman", sub: "Truk, kontainer, status" },
  { href: "/peta", icon: "🌏", title: "Peta 3D", sub: "Supplier & tujuan kirim" },
  { href: "/tanya", icon: "💬", title: "Tanya AI", sub: "Tanya jawab data" },
  { href: "/riwayat", icon: "🕓", title: "Riwayat", sub: "Audit log & pulihkan" },
  { href: "/pengaturan", icon: "⚙️", title: "Pengaturan", sub: "Gudang, komoditas, mode ringan" },
];

export default function Lainnya() {
  return (
    <div className="grid grid-cols-2 gap-3">
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} className="glass rounded-3xl p-4 active:scale-[0.98]">
          <div className="text-3xl">{i.icon}</div>
          <div className="mt-2 font-bold">{i.title}</div>
          <div className="text-xs text-muted">{i.sub}</div>
        </Link>
      ))}
    </div>
  );
}

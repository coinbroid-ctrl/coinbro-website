#!/bin/bash
# HasilBumi OS — klik dua kali untuk menjalankan (Mac)
cd "$(dirname "$0")" || exit 1
echo ""
echo "  HasilBumi OS - sedang disiapkan..."
echo "  JANGAN tutup jendela ini selama aplikasi dipakai."
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "  [!] Node.js belum terpasang. Pasang dulu dari halaman yang terbuka, lalu jalankan file ini lagi."
  open "https://nodejs.org/id/download"
  read -r -p "  Tekan Enter untuk menutup..."
  exit 1
fi

[ -f .env ] || cp .env.example .env

gagal() {
  echo ""
  echo "  [X] Ada yang gagal. Salin tulisan di atas dan kirim ke yang membantu Anda."
  read -r -p "  Tekan Enter untuk menutup..."
  exit 1
}

if [ ! -d node_modules ]; then
  echo "  [1/2] Memasang aplikasi - pertama kali saja, bisa 2-5 menit..."
  npm install || gagal
fi

if [ ! -f prisma/dev.db ]; then
  echo "  [2/2] Menyiapkan database..."
  npx prisma db push || gagal
  npx tsx prisma/seed.ts || gagal
fi

echo ""
echo "  Aplikasi berjalan di http://localhost:3000 (browser akan terbuka sendiri)."
(sleep 12 && open "http://localhost:3000") &
npm run dev

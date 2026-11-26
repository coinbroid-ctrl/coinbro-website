# HasilBumi OS

Aplikasi pencatatan bisnis hasil bumi (cengkeh, mente, dan komoditas lain), dibuat untuk HP Android. Tampilannya 3D futuristik dan ada AI Claude di dalamnya.

Dibangun dengan Next.js 15 (App Router), TypeScript, Tailwind 4, Prisma, React Three Fiber + drei, Framer Motion, dan Claude API.

## Menjalankan

```bash
cd hasilbumi-os
cp .env.example .env        # lalu isi ANTHROPIC_API_KEY, APP_PIN, SESSION_SECRET
npm install
npm run setup               # buat tabel + 3 gudang & 3 komoditas awal
npm run dev                 # http://localhost:3000
```

- `npm run db:demo` mengisi database kosong dengan data contoh (bukan `setup`).
- Untuk produksi: `npm run build && npm start`.
- Buka dari HP di jaringan yang sama lewat `http://IP-laptop:3000`. Di Chrome, pilih **Tambahkan ke layar utama** supaya terpasang seperti aplikasi (PWA).

### Database
Bawaannya SQLite (file `prisma/dev.db`). Untuk PostgreSQL (mis. Supabase/Neon), ganti `provider = "postgresql"` di `prisma/schema.prisma`, isi `DATABASE_URL`, lalu jalankan `npm run db:push`.

### Hosting
Foto nota disimpan di `data/uploads/`. Pakai server yang punya disk tetap (VPS, Railway, Fly.io dengan volume). Di hosting serverless seperti Vercel, file foto dan SQLite tidak bertahan, jadi pakai PostgreSQL dan ganti penyimpanan foto ke S3/R2.

## Keamanan
- `ANTHROPIC_API_KEY` hanya dibaca di server (`src/lib/ai.ts`, `import "server-only"`) dan tidak pernah dikirim ke browser.
- Isi `APP_PIN` untuk mengunci aplikasi. Sesi disimpan di cookie httpOnly yang ditandatangani HMAC dan berlaku 30 hari.

## Aturan data
- **Tidak ada hapus permanen.** Hapus berarti soft delete (`deletedAt`). Data bisa dipulihkan di menu Riwayat.
- **Tanggal asli tidak bisa diubah.** Saat edit, `date` dan `createdAt` diabaikan di server (`src/lib/crud.ts`).
- **Audit log:** setiap buat, edit, hapus, dan pulihkan menyimpan data lama dan data baru (`AuditLog`).
- **Saldo kas** = pemasukan − pengeluaran/biaya yang **dibayar oleh Kas Gudang**. Biaya yang dibayar Bos/Cici tetap tercatat dan ikut di rekap, tapi tidak mengurangi kas.
- **Cicilan** utang/piutang otomatis membuat entri kas yang tertaut (`refId`). Entri kas itu ikut terhapus/terpulihkan bersama cicilannya.
- **Stok** dihitung otomatis per gudang × komoditas: Σ masuk − Σ keluar (karung + kg).

## Fitur AI (`claude-sonnet-5-5`, ubah lewat `AI_MODEL`)
| Fitur | Endpoint |
|---|---|
| Kalimat sehari-hari / suara → draf transaksi (dicek dulu, baru disimpan) | `POST /api/ai/draft` lalu `POST /api/ai/commit` |
| Scan foto nota/timbangan → form terisi otomatis | `POST /api/ai/draft` (dengan `image`) |
| Tanya jawab data | `POST /api/ai/ask` |
| Ringkasan rekap untuk bos + kejanggalan | `POST /api/recap/summary` |

AI memakai *structured output* (JSON schema) supaya drafnya selalu rapi. Bila model menolak permintaan, otomatis dipakai model cadangan (`fallbacks: "default"`). Deteksi kejanggalan dasar tetap jalan **tanpa AI**: stok minus, berat bersih > kotor, susut > 10%, kg/karung tidak wajar, harga jauh dari rata-rata 90 hari, biaya melonjak, dan saldo kas minus.

Input suara memakai Web Speech API (`id-ID`), yang sudah ada di Chrome Android.

## Mode Ringan
Menyala otomatis bila HP terdeteksi lemah (RAM < 4 GB, hemat data, tidak ada WebGL, atau animasi dikurangi), atau bisa diatur manual di Pengaturan. Mode ini mematikan 3D, blur, dan animasi. Kode 3D (three.js) tidak diunduh sama sekali saat Mode Ringan aktif.

## Struktur
```
prisma/schema.prisma       model data
src/lib/                   crud+audit, analytics (stok/rekap/kejanggalan), ai, draft, auth
src/app/api/               REST API
src/app/(halaman)          beranda, catat, kas, utang, kontak, kirim, peta, rekap, tanya, riwayat, pengaturan
src/components/three/      gudang 3D & globe
```

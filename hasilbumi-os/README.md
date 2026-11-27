# HasilBumi OS

Aplikasi pencatatan bisnis hasil bumi (cengkeh, mente, dan komoditas lain), dibuat untuk HP Android. Tampilannya 3D futuristik dan ada AI Claude di dalamnya.

Dibangun dengan Next.js 15 (App Router), TypeScript, Tailwind 4, Prisma, React Three Fiber + drei, Framer Motion, dan Claude API.

## Online (HP + laptop, data sama)

Aplikasi ini dibuat untuk dipasang online. HP dan laptop cukup membuka satu alamat.

1. **Vercel** (https://vercel.com): masuk pakai akun GitHub, lalu **Add New → Project** dan pilih repo aplikasi ini → **Deploy**.
2. Di project Vercel: **Storage → Create Database → Neon (Postgres)** → **Connect**. Langkah ini otomatis mengisi `DATABASE_URL`.
3. **Settings → Environment Variables**, tambahkan:
   - `APP_PIN`: PIN untuk masuk (wajib; tanpa ini aplikasi online menolak dibuka)
   - `ANTHROPIC_API_KEY`: kunci Claude API (untuk fitur AI)
4. Buka **Deployments → ⋯ → Redeploy**.

Saat build, tabel database dibuat dan diisi data awal secara otomatis (3 gudang, 3 komoditas). Data awal hanya diisi kalau database masih kosong.

Di HP: buka alamatnya di Chrome → menu ⋮ → **Tambahkan ke layar utama**.

### Menjalankan di komputer (untuk pengembang)
```bash
cp .env.example .env    # isi DATABASE_URL ke PostgreSQL
npm install
npm run build && npm start      # atau: npx prisma db push && npm run db:seed && npm run dev
```
`npm run db:demo` mengisi database kosong dengan data contoh.

## Keamanan
- `ANTHROPIC_API_KEY` hanya dibaca di server (`src/lib/ai.ts`, `import "server-only"`) dan tidak pernah dikirim ke browser.
- `APP_PIN` wajib saat online. Sesi disimpan di cookie httpOnly yang ditandatangani HMAC dan berlaku 30 hari.
- Foto nota disimpan di database (tabel `Photo`), jadi aman di hosting serverless.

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

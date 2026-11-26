@echo off
title HasilBumi OS
cd /d "%~dp0"
echo.
echo  ===============================================
echo     HasilBumi OS - sedang disiapkan...
echo     JANGAN tutup jendela hitam ini selama dipakai
echo  ===============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo  [!] Program Node.js belum terpasang di laptop ini.
  echo      Browser akan membuka halaman unduhan Node.js.
  echo      Pasang dulu, lalu klik dua kali file MULAI-WINDOWS ini lagi.
  start "" https://nodejs.org/id/download
  echo.
  pause
  exit /b
)

if not exist ".env" copy ".env.example" ".env" >nul

if not exist "node_modules" (
  echo  [1/2] Memasang aplikasi - pertama kali saja, bisa 2-5 menit...
  call npm install
  if errorlevel 1 goto gagal
)

if not exist "prisma\dev.db" (
  echo  [2/2] Menyiapkan database...
  call npx prisma db push
  if errorlevel 1 goto gagal
  call npx tsx prisma\seed.ts
  if errorlevel 1 goto gagal
)

echo.
echo  Aplikasi berjalan. Browser akan terbuka sendiri di http://localhost:3000
echo  Untuk berhenti: tutup jendela hitam ini.
echo.
start "" cmd /c "timeout /t 12 >nul & start http://localhost:3000"
call npm run dev
goto :eof

:gagal
echo.
echo  [X] Ada yang gagal. Foto/salin tulisan di atas dan kirim ke yang membantu Anda.
pause

# opencode

Dua hal ada di repo ini: **situs direktori "Ruang Tautan"** dan proyek latihan Python.

## Situs: Ruang Tautan

Direktori situs berguna, statis, tanpa dependensi.

```
index.html          # struktur halaman
assets/styles.css   # tema gelap/terang, tata letak
assets/app.js       # cari, saring, urut, tandai, tema
assets/data.js      # daftar situs — sunting di sini
```

Menjalankan lokal:

```powershell
python -m http.server 8000
```

Lalu buka http://localhost:8000

Menambah situs: tambah satu baris di `assets/data.js`:

```js
{ name: "Nama", url: "https://contoh.com", desc: "Penjelasan singkat.", category: "dev", tags: ["tag"] },
```

`category` harus salah satu: `dev`, `belajar`, `desain`, `ai`, `produktivitas`, `baca`, `utilitas`.

## Aplikasi: Nulis (`nulis/`)

Rak dan editor novel pribadi. Data disimpan di IndexedDB perangkat, jadi tetap
terbuka tanpa internet setelah dipasang sebagai PWA.

- `nulis/index.html` — rak, editor, mode baca
- `nulis/app.js` — IndexedDB, ekspor/impor, tema, penghitung kata
- `nulis/epub.js` — bongkar berkas EPUB jadi teks per bab
- `nulis/ekspor-epub.js` — rangkai novel jadi berkas `.epub` (EPUB 3)
- `nulis/sw.js` — cache kerangka aplikasi untuk mode offline
- `nulis/manifest.webmanifest` — metadata pemasangan PWA

Impor EPUB mengambil **teksnya saja** (gambar di dalam bab tidak diikutkan,
maks 40 MB per berkas, EPUB ber-DRM ditolak). Sampul buku dipakai sebagai
gambar kartu di rak.

Ekspor EPUB menulis ulang novel (judul, penulis, sinopsis, sampul, seluruh bab)
menjadi `.epub` yang bisa dibuka di Calibre, Apple Books, atau KOReader. Kedua
arah EPUB dikerjakan di browser dengan JSZip yang dibundel di `nulis/vendor/`,
tidak ada permintaan ke CDN.

Penting: data **tidak** tersimpan di repo maupun server. Bersihkan cache browser
dan datanya hilang — pakai **Ekspor** untuk cadangan (JSON bisa diimpor kembali).

## Lingkungan

- OS: Windows 11 (x64)
- Git / Python / winget sudah terpasang

## Mulai

```powershell
git status
```

## Belajar: proyek contoh

`calc.py` adalah kalkulator mini untuk latihan, lengkap dengan tes di
`test_calc.py`. Tujuannya agar kamu bisa mencoba, merusak, lalu memperbaiki
tanpa risiko apa pun.

Jalankan tes:

```powershell
python -m pip install -r requirements-dev.txt
python -m pytest -q
```

Coba hal-hal ini:

- Ubah satu angka di dalam tes, lihat tes jadi **gagal** (merah), lalu
  kembalikan agar lulus lagi (hijau).
- Tambah fungsi baru (misal `pangkat`) di `calc.py`, lalu tulis tesnya.
- Hapus baris `if b == 0` di `bagi()` dan lihat tes mana yang menangkap
  kesalahannya.

## Kontribusi

Lihat [.github/ISSUE_TEMPLATE](.github/ISSUE_TEMPLATE) dan
[.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md).

## Lisensi

[MIT](LICENSE) © 2026 Lian

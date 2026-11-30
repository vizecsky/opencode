# opencode

Workspace proyek.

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

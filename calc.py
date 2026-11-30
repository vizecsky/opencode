"""Kalkulator mini — contoh proyek latihan.

Cara pakai di Python:

    from calc import tambah
    print(tambah(2, 3))   # hasil: 5

Setiap fungsi punya satu tugas saja. Itu prinsip "satu fungsi, satu
pekerjaan" — membuat kode mudah dibaca dan mudah diuji.
"""


def tambah(a: float, b: float) -> float:
    """Mengembalikan hasil a + b."""
    return a + b


def kurang(a: float, b: float) -> float:
    """Mengembalikan hasil a - b."""
    return a - b


def kali(a: float, b: float) -> float:
    """Mengembalikan hasil a * b."""
    return a * b


def bagi(a: float, b: float) -> float:
    """Mengembalikan hasil a / b.

    Membagi dengan nol tidak masuk akal, jadi kita lempar error yang
    jelas supaya pemanggil tahu masalahnya.
    """
    if b == 0:
        raise ValueError("tidak bisa membagi dengan nol")
    return a / b


# Blok di bawah hanya jalan kalau file ini dieksekusi langsung:
#   python calc.py
# Blok ini TIDAK jalan saat file di-import oleh file lain atau oleh tes.
if __name__ == "__main__":
    print("2 + 3 =", tambah(2, 3))
    print("10 / 4 =", bagi(10, 4))

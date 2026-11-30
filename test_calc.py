"""Tes untuk calc.py.

Tes = kode yang memeriksa kode. Kalau hasilnya sesuai harapan, tes lulus.
Kalau tidak, tes gagal dan kita tahu ada yang rusak.

Python mencari fungsi yang namanya diawali "test_" dan menjalankannya
otomatis. Itu sebabnya nama fungsinya selalu "test_...".
"""

import pytest

from calc import bagi, kali, kurang, tambah


def test_tambah():
    # assert artinya "pastikan". Kalau salah, tes gagal.
    assert tambah(2, 3) == 5


def test_tambah_bilangan_negatif():
    assert tambah(-1, -2) == -3


def test_kurang():
    assert kurang(10, 4) == 6


def test_kali():
    assert kali(6, 7) == 42


def test_kali_dengan_nol():
    assert kali(99, 0) == 0


def test_bagi():
    assert bagi(10, 4) == 2.5


def test_bagi_dengan_nol_melempar_error():
    # pytest.raises berarti "pastikan error ini muncul".
    with pytest.raises(ValueError):
        bagi(1, 0)

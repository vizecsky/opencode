/* Aplikasi nulis — penyimpanan lokal (IndexedDB), tanpa jaringan.
   Semua teks milikmu hanya ada di perangkat ini. */

import { bacaEpub } from "./epub.js";
import { buatEpub } from "./ekspor-epub.js";

const DB_NAMA = "nulis";
const DB_VERSI = 2;

let db = null;
let novelAktif = null;   // objek novel yang sedang dibuka
let babAktif = null;     // objek bab yang sedang disunting
let urutanBaca = [];     // daftar bab saat membaca
let indeksBaca = 0;
let waktuSimpan = null;
let waktuPosisi = null;

const el = (id) => document.getElementById(id);

/* ---------------- IndexedDB ---------------- */
function bukaDb() {
  return new Promise((selesai, gagal) => {
    const minta = indexedDB.open(DB_NAMA, DB_VERSI);

    minta.onupgradeneeded = () => {
      const d = minta.result;
      if (!d.objectStoreNames.contains("novel")) {
        const toko = d.createObjectStore("novel", { keyPath: "id" });
        toko.createIndex("diperbarui", "diperbarui");
      }
      if (!d.objectStoreNames.contains("bab")) {
        const toko = d.createObjectStore("bab", { keyPath: "id" });
        toko.createIndex("novelId", "novelId");
      }
      if (!d.objectStoreNames.contains("setelan")) {
        d.createObjectStore("setelan", { keyPath: "kunci" });
      }
      if (!d.objectStoreNames.contains("posisi")) {
        const toko = d.createObjectStore("posisi", { keyPath: "babId" });
        toko.createIndex("novelId", "novelId");
      }
    };

    minta.onsuccess = () => selesai(minta.result);
    minta.onerror = () => gagal(minta.error);
  });
}

function jalan(toko, mode, aksi) {
  return new Promise((selesai, gagal) => {
    const tx = db.transaction(toko, mode);
    const hasil = aksi(tx.objectStore(toko));
    tx.oncomplete = () => selesai(hasil?.result ?? hasil);
    tx.onerror = () => gagal(tx.error);
  });
}

const ambilSemua = (toko) => jalan(toko, "readonly", (s) => s.getAll());
const simpan = (toko, nilai) => jalan(toko, "readwrite", (s) => s.put(nilai));
const hapus = (toko, kunci) => jalan(toko, "readwrite", (s) => s.delete(kunci));

async function hapusNovel(id) {
  const [semuaBab, semuaPosisi] = await Promise.all([ambilSemua("bab"), ambilSemua("posisi")]);
  await Promise.all(semuaBab.filter((b) => b.novelId === id).map((b) => hapus("bab", b.id)));
  await Promise.all(semuaPosisi.filter((p) => p.novelId === id).map((p) => hapus("posisi", p.babId)));
  await hapus("novel", id);
}

const idBaru = () => crypto.randomUUID();
const sekarang = () => Date.now();

/* ---------------- Bantuan tampilan ---------------- */
let waktuToast;
function pesan(teks) {
  const t = el("toast");
  t.textContent = teks;
  t.classList.add("aktif");
  clearTimeout(waktuToast);
  waktuToast = setTimeout(() => t.classList.remove("aktif"), 1800);
}

function tampil(nama) {
  for (const v of ["rak", "tulis", "baca"]) el(v).hidden = v !== nama;
  document.body.classList.toggle("fokus", nama === "baca" && el("btn-fokus").getAttribute("aria-pressed") === "true");
  window.scrollTo({ top: 0, behavior: "instant" });
}

const hitungKata = (teks) => teks.trim().split(/\s+/).filter(Boolean).length;

function formatTanggal(ms) {
  return new Date(ms).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

const singkat = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)} rb` : String(n));

/* ---------------- Tema antarmuka ---------------- */
const TEMA = ["gelap", "terang"];

function pasangTema(t) {
  document.documentElement.dataset.tema = t;
  el("btn-tema").textContent = t === "gelap" ? "◐" : "◑";
  localStorage.setItem("nulis:tema", t);
}

/* ---------------- Setelan baca ---------------- */
const BAWAAN_BACA = { tema: "gelap", huruf: "serif", ukuran: 17, baris: 18, lebar: 34 };
const HURUF = { serif: "var(--serif)", sans: "var(--sans)", mono: "var(--mono)" };

function bacaSetelan() {
  try {
    return { ...BAWAAN_BACA, ...JSON.parse(localStorage.getItem("nulis:baca") || "{}") };
  } catch {
    return { ...BAWAAN_BACA };
  }
}

function pasangSetelan(s) {
  const r = document.documentElement;
  r.dataset.baca = s.tema;
  r.style.setProperty("--baca-huruf", HURUF[s.huruf] || HURUF.serif);
  r.style.setProperty("--baca-ukuran", `${s.ukuran / 16}rem`);
  r.style.setProperty("--baca-baris", (s.baris / 10).toFixed(2));
  r.style.setProperty("--baca-lebar", `${s.lebar}rem`);

  for (const b of document.querySelectorAll("[data-tema-baca]")) {
    b.setAttribute("aria-pressed", String(b.dataset.temaBaca === s.tema));
  }
  for (const b of document.querySelectorAll("[data-huruf]")) {
    b.setAttribute("aria-pressed", String(b.dataset.huruf === s.huruf));
  }
  el("atur-ukuran").value = s.ukuran;
  el("atur-baris").value = s.baris;
  el("atur-lebar").value = s.lebar;
  el("keluaran-ukuran").textContent = `${s.ukuran}px`;
  el("keluaran-baris").textContent = (s.baris / 10).toFixed(1);
  el("keluaran-lebar").textContent = `${s.lebar}rem`;

  localStorage.setItem("nulis:baca", JSON.stringify(s));
}

let setelan = bacaSetelan();

/* ---------------- Rak ---------------- */
function inisial(judul) {
  return String(judul || "?")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((k) => k[0] || "")
    .join("")
    .toUpperCase() || "?";
}

function rasioNovel(bab, posisi) {
  if (!bab.length) return 0;
  const peta = new Map(posisi.map((p) => [p.babId, p]));
  let total = 0;
  bab.forEach((b, i) => {
    const p = peta.get(b.id);
    total += p ? Math.min(1, (i + Math.min(1, p.rasio || 0)) / bab.length) : i / bab.length;
  });
  return total / bab.length;
}

async function renderRak() {
  const novel = await ambilSemua("novel");
  const semuaBab = await ambilSemua("bab");
  const semuaPosisi = await ambilSemua("posisi");

  novel.sort((a, b) => (b.terakhirBaca || b.diperbarui) - (a.terakhirBaca || a.diperbarui));

  const kisi = el("kisi-rak");
  kisi.replaceChildren();
  el("rak-kosong").hidden = novel.length > 0;
  el("versi-data").textContent = `${novel.length} novel`;

  for (const n of novel) {
    const bab = semuaBab.filter((b) => b.novelId === n.id).sort((a, b) => a.urutan - b.urutan);
    const kata = bab.reduce((j, b) => j + hitungKata(b.isi || ""), 0);
    const posisi = semuaPosisi.filter((p) => p.novelId === n.id);
    const rasio = rasioNovel(bab, posisi);

    const node = el("tpl-kartu").content.cloneNode(true);
    const kartu = node.querySelector(".kartu");
    kartu.dataset.id = n.id;

    const img = node.querySelector(".kartu__sampul img");
    if (n.sampul) {
      img.src = n.sampul;
      img.hidden = false;
    }
    node.querySelector(".kartu__inisial").textContent = inisial(n.judul);
    node.querySelector(".kartu__emoji").textContent = n.emoji || "";
    node.querySelector(".kartu__judul").textContent = n.judul;
    node.querySelector(".kartu__meta").textContent =
      `${bab.length} bab · ${singkat(kata)} kata${rasio > 0 ? ` · ${Math.round(rasio * 100)}%` : ""}`;
    node.querySelector(".kartu__progres span").style.width = `${rasio * 100}%`;
    node.querySelector(".kartu__buka").setAttribute("aria-label", `Baca ${n.judul}`);

    node.querySelector('[data-aksi="buka"]').addEventListener("click", () => bukaBaca(n.id));
    node.querySelector('[data-aksi="tulis"]').addEventListener("click", () => bukaTulis(n.id));
    node.querySelector('[data-aksi="hapus"]').addEventListener("click", async () => {
      if (!confirm(`Hapus "${n.judul}" beserta semua babnya?`)) return;
      await hapusNovel(n.id);
      pesan("Novel dihapus");
      renderRak();
      renderLanjut();
    });

    kisi.append(node);
  }

  await renderLanjut();
}

async function renderLanjut() {
  const novel = (await ambilSemua("novel"))
    .filter((n) => n.terakhirBaca)
    .sort((a, b) => b.terakhirBaca - a.terakhirBaca);

  const kotak = el("lanjut");
  const n = novel[0];
  if (!n) {
    kotak.hidden = true;
    return;
  }

  const bab = (await ambilSemua("bab")).filter((b) => b.novelId === n.id).sort((a, b) => a.urutan - b.urutan);
  const posisi = (await ambilSemua("posisi")).filter((p) => p.novelId === n.id);
  const terakhir = posisi.sort((a, b) => b.waktu - a.waktu)[0];
  const babTerakhir = bab.find((b) => b.id === terakhir?.babId) || bab[0];
  const rasio = rasioNovel(bab, posisi);

  kotak.hidden = false;
  const img = el("lanjut").querySelector(".lanjut__sampul");
  if (n.sampul) {
    img.src = n.sampul;
    img.hidden = false;
  } else {
    img.hidden = true;
  }
  el("lanjut-judul").textContent = n.judul;
  el("lanjut-bab").textContent = babTerakhir ? `Bab ${bab.indexOf(babTerakhir) + 1} · ${Math.round(rasio * 100)}% selesai` : "";
  el("lanjut-isi").style.width = `${rasio * 100}%`;
  el("lanjut-tombol").onclick = () => bukaBaca(n.id, babTerakhir?.id);
}

async function perbaruiInfoSimpanan() {
  const info = el("info-simpanan");
  try {
    const { usage, quota } = await navigator.storage.estimate();
    const mb = (n) => (n / 1048576).toFixed(1);
    info.textContent = `Terpakai ${mb(usage)} MB dari sekitar ${mb(quota)} MB kuota. Tersimpan lokal.`;
  } catch {
    info.textContent = "Tersimpan di perangkat ini.";
  }
  el("peringatan").hidden = false;
}

/* ---------------- Novel baru ---------------- */
async function novelBaru() {
  const n = {
    id: idBaru(),
    judul: "Novel tanpa judul",
    penulis: "",
    sinopsis: "",
    emoji: "📖",
    sampul: "",
    dibuat: sekarang(),
    diperbarui: sekarang(),
  };
  await simpan("novel", n);
  // Novel baru langsung punya satu bab supaya bisa menulis tanpa klik tambahan.
  const bab = {
    id: idBaru(),
    novelId: n.id,
    judul: "Bab 1",
    isi: "",
    urutan: 0,
    diperbarui: sekarang(),
  };
  await simpan("bab", bab);
  await bukaTulis(n.id);
}

/* ---------------- Editor ---------------- */
async function bukaTulis(novelId) {
  const n = (await ambilSemua("novel")).find((x) => x.id === novelId);
  if (!n) return pesan("Novel tidak ditemukan");

  novelAktif = n;
  babAktif = null;

  const form = el("form-meta").elements;
  form.judul.value = n.judul;
  form.penulis.value = n.penulis || "";
  form.emoji.value = n.emoji || "";
  form.sinopsis.value = n.sinopsis || "";

  await renderBab();
  tampil("tulis");
}

async function renderBab(pilihId) {
  const bab = (await ambilSemua("bab"))
    .filter((b) => b.novelId === novelAktif.id)
    .sort((a, b) => a.urutan - b.urutan);

  const daftar = el("daftar-bab");
  daftar.replaceChildren();
  el("bab-kosong").hidden = bab.length > 0;

  bab.forEach((b, i) => {
    const li = document.createElement("li");
    li.dataset.id = b.id;

    const pilih = document.createElement("button");
    pilih.type = "button";
    pilih.className = "bab__pilih";
    pilih.textContent = b.judul || `Bab ${i + 1}`;
    pilih.setAttribute("aria-current", String(b.id === babAktif?.id));
    pilih.addEventListener("click", () => muatBab(b.id));

    const naik = document.createElement("button");
    naik.type = "button";
    naik.className = "bab__urut";
    naik.textContent = "▲";
    naik.setAttribute("aria-label", "Naikkan bab");
    naik.addEventListener("click", () => geserBab(b.id, -1));

    const turun = document.createElement("button");
    turun.type = "button";
    turun.className = "bab__urut";
    turun.textContent = "▼";
    turun.setAttribute("aria-label", "Turunkan bab");
    turun.addEventListener("click", () => geserBab(b.id, 1));

    li.append(pilih, naik, turun);
    daftar.append(li);
  });

  const target = pilihId || (bab[0] && bab[0].id);
  if (target) await muatBab(target);
  else kosongkanEditor();
}

async function geserBab(id, arah) {
  const bab = (await ambilSemua("bab"))
    .filter((b) => b.novelId === novelAktif.id)
    .sort((a, b) => a.urutan - b.urutan);

  const i = bab.findIndex((b) => b.id === id);
  const j = i + arah;
  if (i < 0 || j < 0 || j >= bab.length) return;

  [bab[i].urutan, bab[j].urutan] = [bab[j].urutan, bab[i].urutan];
  await Promise.all([simpan("bab", bab[i]), simpan("bab", bab[j])]);
  await renderBab(babAktif?.id);
}

async function muatBab(id) {
  await simpanSekarang();

  const b = (await ambilSemua("bab")).find((x) => x.id === id);
  if (!b) return;

  babAktif = b;
  el("judul-bab").value = b.judul || "";
  el("isi-bab").value = b.isi || "";
  el("hitung-kata").textContent = `${hitungKata(b.isi || "")} kata`;

  for (const li of el("daftar-bab").children) {
    li.querySelector(".bab__pilih").setAttribute("aria-current", String(li.dataset.id === id));
  }
}

function kosongkanEditor() {
  babAktif = null;
  el("judul-bab").value = "";
  el("isi-bab").value = "";
  el("hitung-kata").textContent = "0 kata";
}

async function babBaru() {
  if (!novelAktif) return;

  const bab = (await ambilSemua("bab")).filter((b) => b.novelId === novelAktif.id);
  const baru = {
    id: idBaru(),
    novelId: novelAktif.id,
    judul: `Bab ${bab.length + 1}`,
    isi: "",
    urutan: bab.length,
    diperbarui: sekarang(),
  };
  await simpan("bab", baru);
  novelAktif.diperbarui = sekarang();
  await simpan("novel", novelAktif);

  await renderBab(baru.id);
  el("isi-bab").focus();
}

/* Simpan otomatis: tunggu 700 ms setelah berhenti mengetik. */
function jadwalkanSimpan() {
  el("status-simpan").textContent = "menyimpan…";
  clearTimeout(waktuSimpan);
  waktuSimpan = setTimeout(simpanSekarang, 700);
}

async function simpanSekarang() {
  clearTimeout(waktuSimpan);
  if (!babAktif) return;

  babAktif.judul = el("judul-bab").value.trim();
  babAktif.isi = el("isi-bab").value;
  babAktif.diperbarui = sekarang();
  await simpan("bab", babAktif);

  if (novelAktif) {
    novelAktif.diperbarui = sekarang();
    await simpan("novel", novelAktif);
  }

  el("status-simpan").textContent = `tersimpan ${new Date().toLocaleTimeString("id-ID")}`;
  const li = el("daftar-bab").querySelector(`li[data-id="${babAktif?.id}"]`);
  if (li) li.querySelector(".bab__pilih").textContent = babAktif.judul || "Bab tanpa judul";
}

async function hapusBabAktif() {
  if (!babAktif || !confirm("Hapus bab ini?")) return;

  await hapus("bab", babAktif.id);
  const sisa = (await ambilSemua("bab"))
    .filter((b) => b.novelId === novelAktif.id)
    .sort((a, b) => a.urutan - b.urutan);

  await Promise.all(sisa.map((b, i) => { b.urutan = i; return simpan("bab", b); }));

  babAktif = null;
  pesan("Bab dihapus");
  if (sisa[0]) await renderBab(sisa[0].id);
  else { await renderBab(); kosongkanEditor(); }
}

/* ---------------- Baca ---------------- */
async function bukaBaca(novelId, babId) {
  const n = (await ambilSemua("novel")).find((x) => x.id === novelId);
  if (!n) return pesan("Novel tidak ditemukan");

  urutanBaca = (await ambilSemua("bab"))
    .filter((b) => b.novelId === n.id)
    .sort((a, b) => a.urutan - b.urutan);

  if (!urutanBaca.length) {
    pesan("Novel ini belum punya bab");
    return bukaTulis(n.id);
  }

  novelAktif = n;
  n.terakhirBaca = sekarang();
  await simpan("novel", n);

  const posisi = (await ambilSemua("posisi")).filter((p) => p.novelId === n.id).sort((a, b) => b.waktu - a.waktu);
  indeksBaca = babId
    ? Math.max(0, urutanBaca.findIndex((b) => b.id === babId))
    : Math.max(0, urutanBaca.findIndex((b) => b.id === posisi[0]?.babId));

  pasangSetelan(setelan);
  await tampilkanBab(indeksBaca, posisi.find((p) => p.babId === urutanBaca[indeksBaca]?.id)?.rasio || 0);
  tampil("baca");
}

async function tampilkanBab(i, rasioAwal = 0) {
  const b = urutanBaca[i];
  if (!b) return;

  indeksBaca = i;
  el("baca-seri").textContent = novelAktif.judul;
  el("baca-bab-kepala").textContent = b.judul || `Bab ${i + 1}`;
  el("baca-lokasi").textContent = novelAktif.penulis ? `oleh ${novelAktif.penulis}` : "tanpa penulis";
  el("baca-judul").textContent = b.judul || `Bab ${i + 1}`;

  const teks = el("baca-teks");
  teks.replaceChildren();
  for (const p of (b.isi || "").split(/\n\s*\n/)) {
    const par = document.createElement("p");
    par.textContent = p;
    teks.append(par);
  }
  if (!teks.children.length) teks.textContent = "(bab masih kosong)";

  el("bab-sebelum").disabled = i <= 0;
  el("bab-lanjut").disabled = i >= urutanBaca.length - 1;
  el("baca-posisi").textContent = `${i + 1} / ${urutanBaca.length}`;

  renderDaftarIsi();
  window.scrollTo({ top: 0, behavior: "instant" });
  document.title = `${b.judul || `Bab ${i + 1}`} — ${novelAktif.judul}`;

  requestAnimationFrame(() => {
    const tinggi = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: rasioAwal * Math.max(0, tinggi), behavior: "instant" });
    perbaruiProgres();
  });
}

function renderDaftarIsi() {
  const daftar = el("daftar-isi");
  daftar.replaceChildren();
  urutanBaca.forEach((b, i) => {
    const li = document.createElement("li");
    const tombol = document.createElement("button");
    tombol.type = "button";
    tombol.innerHTML = `<span class="nomor">${i + 1}.</span>`;
    tombol.append(document.createTextNode(b.judul || `Bab ${i + 1}`));
    tombol.setAttribute("aria-current", String(i === indeksBaca));
    tombol.addEventListener("click", async () => {
      await simpanPosisi();
      tutupLembar("lembar-daftar");
      await tampilkanBab(i);
    });
    li.append(tombol);
    daftar.append(li);
  });
}

function perbaruiProgres() {
  const tinggi = document.documentElement.scrollHeight - window.innerHeight;
  const rasio = tinggi > 0 ? Math.min(1, Math.max(0, window.scrollY / tinggi)) : 1;
  const bab = urutanBaca[indeksBaca];
  const total = urutanBaca.length ? (indeksBaca + rasio) / urutanBaca.length : 0;
  el("baca-progres").style.width = `${total * 100}%`;
  return rasio;
}

function jadwalkanPosisi() {
  const rasio = perbaruiProgres();
  clearTimeout(waktuPosisi);
  waktuPosisi = setTimeout(() => simpanPosisi(rasio), 400);
}

async function simpanPosisi(rasio = perbaruiProgres()) {
  clearTimeout(waktuPosisi);
  const b = urutanBaca[indeksBaca];
  if (!b) return;
  await simpan("posisi", { babId: b.id, novelId: novelAktif.id, rasio, waktu: sekarang() });
}

/* ---------------- Impor EPUB ---------------- */
const BATAS_EPUB = 40 * 1048576;

function setKemajuan(teks, rasio) {
  const kotak = el("kemajuan");
  kotak.hidden = !teks;
  el("kemajuan-teks").textContent = teks || "";
  el("kemajuan-bar").value = rasio || 0;
}

async function imporEpub(daftar) {
  const berkas = [...daftar].filter((f) => /\.epub$/i.test(f.name));
  if (!berkas.length) return pesan("Tidak ada berkas .epub");

  let berhasil = 0;
  const gagal = [];

  for (const f of berkas) {
    if (f.size > BATAS_EPUB) {
      gagal.push(`${f.name}: lebih dari 40 MB`);
      continue;
    }

    try {
      setKemajuan(`Membongkar ${f.name}…`, 0);
      const buku = await bacaEpub(f, (p) => setKemajuan(`Membaca ${f.name} — ${Math.round(p * 100)}%`, p));

      const novel = {
        id: idBaru(),
        judul: buku.judul || f.name.replace(/\.epub$/i, ""),
        penulis: buku.penulis || "",
        sinopsis: `Diimpor dari ${f.name}.`,
        emoji: "📗",
        sampul: buku.sampul || "",
        bahasa: buku.bahasa || "id",
        dibuat: sekarang(),
        diperbarui: sekarang(),
      };
      await simpan("novel", novel);

      let urutan = 0;
      for (const b of buku.bab) {
        await simpan("bab", {
          id: idBaru(),
          novelId: novel.id,
          judul: (b.judul || `Bab ${urutan + 1}`).slice(0, 120),
          isi: b.isi,
          urutan: urutan++,
          diperbarui: sekarang(),
        });
      }

      berhasil++;
    } catch (e) {
      gagal.push(`${f.name}: ${e.message || "gagal dibaca"}`);
    }
  }

  setKemajuan("");
  await renderRak();
  await perbaruiInfoSimpanan();

  if (berhasil) pesan(`${berhasil} buku diimpor`);
  if (gagal.length) alert(`Sebagian gagal diimpor:\n\n${gagal.join("\n")}`);
}

/* ---------------- Ekspor EPUB ---------------- */
async function eksporEpub(novelId) {
  const id = novelId || novelAktif?.id;
  const n = (await ambilSemua("novel")).find((x) => x.id === id);
  if (!n) return pesan("Novel tidak ditemukan");

  const bab = (await ambilSemua("bab"))
    .filter((b) => b.novelId === n.id)
    .sort((a, b) => a.urutan - b.urutan);

  if (!bab.length) return pesan("Belum ada bab untuk diekspor");

  try {
    pesan("Menyiapkan .epub…");
    const blob = await buatEpub(n, bab);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${n.judul.replace(/[\\/:*?"<>|]/g, "-").slice(0, 60) || "novel"}.epub`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    pesan(`${bab.length} bab diekspor`);
  } catch (e) {
    alert(`Gagal membuat EPUB: ${e.message}`);
  }
}

/* ---------------- Ekspor / Impor JSON ---------------- */
async function ekspor() {
  const data = {
    aplikasi: "nulis",
    versi: 2,
    waktu: new Date().toISOString(),
    novel: await ambilSemua("novel"),
    bab: await ambilSemua("bab"),
    posisi: await ambilSemua("posisi"),
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nulis-cadangan-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  pesan(`Diekspor: ${data.novel.length} novel`);
}

async function impor(berkas) {
  let data;
  try {
    data = JSON.parse(await berkas.text());
  } catch {
    return pesan("File bukan JSON yang valid");
  }
  if (!Array.isArray(data.novel) || !Array.isArray(data.bab)) {
    return pesan("Struktur cadangan tidak dikenali");
  }

  const peta = new Map();
  let jmlNovel = 0;
  let jmlBab = 0;

  for (const n of data.novel) {
    if (!n?.judul) continue;
    const id = idBaru();
    peta.set(n.id, id);
    await simpan("novel", {
      id,
      judul: String(n.judul).slice(0, 120),
      penulis: String(n.penulis || "").slice(0, 60),
      sinopsis: String(n.sinopsis || "").slice(0, 600),
      emoji: String(n.emoji || "📖").slice(0, 4),
      sampul: typeof n.sampul === "string" ? n.sampul : "",
      bahasa: String(n.bahasa || "id").slice(0, 12),
      dibuat: Number(n.dibuat) || sekarang(),
      diperbarui: sekarang(),
    });
    jmlNovel++;
  }

  for (const b of data.bab) {
    const induk = peta.get(b?.novelId);
    if (!induk || typeof b.isi !== "string") continue;
    await simpan("bab", {
      id: idBaru(),
      novelId: induk,
      judul: String(b.judul || "Bab").slice(0, 120),
      isi: b.isi,
      urutan: Number(b.urutan) || 0,
      diperbarui: sekarang(),
    });
    jmlBab++;
  }

  pesan(`Diimpor ${jmlNovel} novel, ${jmlBab} bab`);
  await renderRak();
  await perbaruiInfoSimpanan();
}

/* ---------------- Lembar ---------------- */
function bukaLembar(id) {
  el(id).hidden = false;
  const fokus = el(id).querySelector("button");
  fokus?.focus({ preventScroll: true });
}

function tutupLembar(id) {
  el(id).hidden = true;
}

/* ---------------- Bootstrap ---------------- */
function ikat() {
  el("ke-rak").addEventListener("click", async () => {
    await simpanSekarang();
    await simpanPosisi();
    tampil("rak");
    renderRak();
  });
  el("tulis-kembali").addEventListener("click", async () => { await simpanSekarang(); tampil("rak"); renderRak(); });

  el("baca-kembali").addEventListener("click", async () => {
    await simpanPosisi();
    tampil("tulis");
    if (novelAktif) renderBab(urutanBaca[indeksBaca]?.id);
  });

  el("btn-baru").addEventListener("click", novelBaru);
  el("btn-bab").addEventListener("click", babBaru);
  el("btn-hapus-bab").addEventListener("click", hapusBabAktif);
  el("btn-baca-bab").addEventListener("click", async () => {
    await simpanSekarang();
    if (novelAktif && babAktif) bukaBaca(novelAktif.id, babAktif.id);
  });
  el("btn-ekspor-epub").addEventListener("click", async () => { await simpanSekarang(); eksporEpub(); });

  el("btn-ekspor").addEventListener("click", ekspor);
  el("btn-impor").addEventListener("click", () => el("berkas-impor").click());
  el("berkas-impor").addEventListener("change", (e) => {
    if (e.target.files[0]) impor(e.target.files[0]);
    e.target.value = "";
  });

  el("btn-epub").addEventListener("click", () => el("berkas-epub").click());
  el("berkas-epub").addEventListener("change", (e) => {
    imporEpub(e.target.files);
    e.target.value = "";
  });

  el("lanjut-tombol").addEventListener("click", () => {});

  el("isi-bab").addEventListener("input", () => {
    el("hitung-kata").textContent = `${hitungKata(el("isi-bab").value)} kata`;
    jadwalkanSimpan();
  });
  el("judul-bab").addEventListener("input", jadwalkanSimpan);

  el("form-meta").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!novelAktif) return;
    const f = e.target.elements;
    novelAktif.judul = f.judul.value.trim() || "Novel tanpa judul";
    novelAktif.penulis = f.penulis.value.trim();
    novelAktif.emoji = f.emoji.value.trim() || "📖";
    novelAktif.sinopsis = f.sinopsis.value.trim();
    novelAktif.diperbarui = sekarang();
    await simpan("novel", novelAktif);
    pesan("Detail tersimpan");
  });

  el("btn-tema").addEventListener("click", () => {
    const i = TEMA.indexOf(document.documentElement.dataset.tema);
    pasangTema(TEMA[(i + 1) % TEMA.length]);
  });

  /* Baca: navigasi */
  el("bab-sebelum").addEventListener("click", async () => {
    await simpanPosisi();
    tampilkanBab(indeksBaca - 1);
  });
  el("bab-lanjut").addEventListener("click", async () => {
    await simpanPosisi();
    tampilkanBab(indeksBaca + 1);
  });
  window.addEventListener("scroll", jadwalkanPosisi, { passive: true });
  window.addEventListener("resize", perbaruiProgres);

  /* Baca: setelan */
  el("btn-setelan").addEventListener("click", () => bukaLembar("lembar-setelan"));
  el("tutup-setelan").addEventListener("click", () => tutupLembar("lembar-setelan"));
  el("baca-buka-daftar").addEventListener("click", () => bukaLembar("lembar-daftar"));
  el("tutup-daftar").addEventListener("click", () => tutupLembar("lembar-daftar"));

  for (const b of document.querySelectorAll("[data-tema-baca]")) {
    b.addEventListener("click", () => { setelan.tema = b.dataset.temaBaca; pasangSetelan(setelan); });
  }
  for (const b of document.querySelectorAll("[data-huruf]")) {
    b.addEventListener("click", () => { setelan.huruf = b.dataset.huruf; pasangSetelan(setelan); });
  }
  for (const [id, kunci] of [["atur-ukuran", "ukuran"], ["atur-baris", "baris"], ["atur-lebar", "lebar"]]) {
    el(id).addEventListener("input", (e) => {
      setelan[kunci] = Number(e.target.value);
      pasangSetelan(setelan);
    });
  }
  el("atur-ulang").addEventListener("click", () => {
    setelan = { ...BAWAAN_BACA };
    pasangSetelan(setelan);
  });

  el("btn-fokus").addEventListener("click", () => {
    const aktif = el("btn-fokus").getAttribute("aria-pressed") === "true";
    el("btn-fokus").setAttribute("aria-pressed", String(!aktif));
    document.body.classList.toggle("fokus", !aktif);
  });

  /* Papan ketik */
  document.addEventListener("keydown", (e) => {
    const diInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      simpanSekarang();
      pesan("Tersimpan");
      return;
    }
    if (e.key === "Escape") {
      const lembarTerbuka = ["lembar-setelan", "lembar-daftar"].find((id) => !el(id).hidden);
      if (lembarTerbuka) return tutupLembar(lembarTerbuka);
      if (!el("tulis").hidden && !diInput) el("tulis-kembali").click();
      return;
    }
    if (!el("baca").hidden && !diInput) {
      if (e.key === "ArrowRight" && !el("bab-lanjut").disabled) el("bab-lanjut").click();
      if (e.key === "ArrowLeft" && !el("bab-sebelum").disabled) el("bab-sebelum").click();
    }
  });

  /* Klik latar untuk menutup lembar */
  for (const id of ["lembar-setelan", "lembar-daftar"]) {
    el(id).addEventListener("click", (e) => { if (e.target === el(id)) tutupLembar(id); });
  }

  window.addEventListener("beforeunload", () => { if (babAktif) simpanSekarang(); if (novelAktif) simpanPosisi(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && babAktif) simpanSekarang();
    if (document.hidden && !el("baca").hidden) simpanPosisi();
  });
}

async function mulai() {
  if (!("indexedDB" in window)) {
    document.body.innerHTML = "<p style='padding:2rem'>Browser ini tidak mendukung IndexedDB.</p>";
    return;
  }

  db = await bukaDb();
  pasangTema(localStorage.getItem("nulis:tema") || "gelap");
  pasangSetelan(setelan);
  ikat();
  await renderRak();
  await perbaruiInfoSimpanan();

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

mulai();

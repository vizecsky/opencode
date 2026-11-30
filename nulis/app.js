/* Aplikasi nulis — penyimpanan lokal (IndexedDB), tanpa jaringan.
   Semua teks milikmu hanya ada di perangkat ini. */

import { bacaEpub } from "./epub.js";

const DB_NAMA = "nulis";
const DB_VERSI = 1;

let db = null;
let novelAktif = null;   // objek novel yang sedang dibuka
let babAktif = null;     // objek bab yang sedang disunting
let waktuSimpan = null;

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
  const semuaBab = await ambilSemua("bab");
  await Promise.all(semuaBab.filter((b) => b.novelId === id).map((b) => hapus("bab", b.id)));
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
  window.scrollTo({ top: 0, behavior: "instant" });
}

const hitungKata = (teks) => teks.trim().split(/\s+/).filter(Boolean).length;

function formatTanggal(ms) {
  return new Date(ms).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

/* ---------------- Tema ---------------- */
const TEMA = ["gelap", "terang", "baca"];

function pasangTema(t) {
  document.documentElement.dataset.tema = t;
  localStorage.setItem("nulis:tema", t);
}

/* ---------------- Rak ---------------- */
async function renderRak() {
  const novel = await ambilSemua("novel");
  const semuaBab = await ambilSemua("bab");

  novel.sort((a, b) => b.diperbarui - a.diperbarui);

  const kisi = el("kisi-rak");
  kisi.replaceChildren();
  el("rak-kosong").hidden = novel.length > 0;
  el("versi-data").textContent = `${novel.length} novel`;

  for (const n of novel) {
    const bab = semuaBab.filter((b) => b.novelId === n.id);
    const kata = bab.reduce((j, b) => j + hitungKata(b.isi || ""), 0);

    const node = el("tpl-kartu").content.cloneNode(true);
    const sampul = node.querySelector(".kartu__sampul");
    if (n.sampul) {
      sampul.src = n.sampul;
      sampul.hidden = false;
      node.querySelector(".kartu__emoji").hidden = true;
    } else {
      node.querySelector(".kartu__emoji").textContent = n.emoji || "📖";
    }
    node.querySelector(".kartu__judul").textContent = n.judul;
    node.querySelector(".kartu__penulis").textContent = n.penulis ? `oleh ${n.penulis}` : "tanpa penulis";
    node.querySelector(".kartu__sinopsis").textContent = n.sinopsis || "Belum ada sinopsis.";
    node.querySelector(".kartu__meta").textContent =
      `${bab.length} bab · ${kata.toLocaleString("id-ID")} kata · diubah ${formatTanggal(n.diperbarui)}`;

    const kartu = node.querySelector(".kartu");
    kartu.dataset.id = n.id;
    kartu.querySelector('[data-aksi="tulis"]').addEventListener("click", () => bukaTulis(n.id));
    kartu.querySelector('[data-aksi="baca"]').addEventListener("click", () => bukaBaca(n.id));
    kartu.querySelector('[data-aksi="hapus"]').addEventListener("click", async () => {
      if (!confirm(`Hapus "${n.judul}" beserta semua babnya?`)) return;
      await hapusNovel(n.id);
      pesan("Novel dihapus");
      renderRak();
    });

    kisi.append(node);
  }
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
    dibuat: sekarang(),
    diperbarui: sekarang(),
  };
  await simpan("novel", n);
  await bukaTulis(n.id);
}

/* ---------------- Editor ---------------- */
async function bukaTulis(novelId) {
  const n = (await ambilSemua("novel")).find((x) => x.id === novelId);
  if (!n) return pesan("Novel tidak ditemukan");

  novelAktif = n;
  babAktif = null;

  const form = el("form-meta");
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
  el("hitung-kata").textContent = `${hitungKata(b.isi || "").toLocaleString("id-ID")} kata`;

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
  await renderJudulBab();
}

async function renderJudulBab() {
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

  novelAktif = n;

  const bab = (await ambilSemua("bab"))
    .filter((b) => b.novelId === n.id)
    .sort((a, b) => a.urutan - b.urutan);

  if (!bab.length) {
    pesan("Novel ini belum punya bab");
    return bukaTulis(n.id);
  }

  const i = babId ? bab.findIndex((b) => b.id === babId) : 0;
  const b = bab[Math.max(0, i)];

  el("baca-lokasi").textContent = `${n.judul}${n.penulis ? ` · ${n.penulis}` : ""}`;
  el("baca-judul").textContent = b.judul || `Bab ${i + 1}`;
  el("baca-teks").textContent = b.isi || "(bab masih kosong)";

  const sebelum = el("bab-sebelum");
  const lanjut = el("bab-lanjut");
  sebelum.disabled = i <= 0;
  lanjut.disabled = i >= bab.length - 1;
  sebelum.onclick = () => bukaBaca(n.id, bab[i - 1].id);
  lanjut.onclick = () => bukaBaca(n.id, bab[i + 1].id);

  tampil("baca");
  el("baca-judul").dataset.novel = n.id;
  el("baca-judul").dataset.bab = b.id;

  localStorage.setItem("nulis:huruf", localStorage.getItem("nulis:huruf") || "17");
  pasangHuruf(Number(localStorage.getItem("nulis:huruf")));
}

function pasangHuruf(px) {
  const nilai = Math.min(26, Math.max(14, px));
  document.documentElement.style.setProperty("--baca-huruf", `${nilai / 16}rem`);
  localStorage.setItem("nulis:huruf", String(nilai));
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
  if (gagal.length) {
    alert(`Sebagian gagal diimpor:\n\n${gagal.join("\n")}`);
  }
}

/* ---------------- Ekspor / Impor ---------------- */
async function ekspor() {
  const data = {
    aplikasi: "nulis",
    versi: 1,
    waktu: new Date().toISOString(),
    novel: await ambilSemua("novel"),
    bab: await ambilSemua("bab"),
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
  renderRak();
  perbaruiInfoSimpanan();
}

/* ---------------- Bootstrap ---------------- */
function ikat() {
  el("ke-rak").addEventListener("click", async () => { await simpanSekarang(); tampil("rak"); renderRak(); });
  el("tulis-kembali").addEventListener("click", async () => { await simpanSekarang(); tampil("rak"); renderRak(); });
  el("baca-kembali").addEventListener("click", () => { tampil("tulis"); if (novelAktif) renderBab(el("baca-judul").dataset.bab); });
  el("btn-baru").addEventListener("click", novelBaru);
  el("btn-bab").addEventListener("click", babBaru);
  el("btn-hapus-bab").addEventListener("click", hapusBabAktif);
  el("btn-baca-bab").addEventListener("click", async () => {
    await simpanSekarang();
    if (novelAktif && babAktif) bukaBaca(novelAktif.id, babAktif.id);
  });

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

  el("isi-bab").addEventListener("input", () => {
    el("hitung-kata").textContent = `${hitungKata(el("isi-bab").value).toLocaleString("id-ID")} kata`;
    jadwalkanSimpan();
  });
  el("judul-bab").addEventListener("input", jadwalkanSimpan);

  el("form-meta").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!novelAktif) return;
    const f = e.target;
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
  el("btn-tema-baca").addEventListener("click", () => {
    const i = TEMA.indexOf(document.documentElement.dataset.tema);
    pasangTema(TEMA[(i + 1) % TEMA.length]);
  });

  el("btn-kecil").addEventListener("click", () => pasangHuruf(Number(localStorage.getItem("nulis:huruf") || 17) - 1));
  el("btn-besar").addEventListener("click", () => pasangHuruf(Number(localStorage.getItem("nulis:huruf") || 17) + 1));

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      simpanSekarang();
      pesan("Tersimpan");
    }
    if (e.key === "Escape" && !el("tulis").hidden) {
      el("tulis-kembali").click();
    }
  });

  // Simpan saat halaman ditinggal atau disembunyikan.
  window.addEventListener("beforeunload", () => { if (babAktif) simpanSekarang(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && babAktif) simpanSekarang(); });
}

async function mulai() {
  if (!("indexedDB" in window)) {
    document.body.innerHTML = "<p style='padding:2rem'>Browser ini tidak mendukung IndexedDB.</p>";
    return;
  }

  db = await bukaDb();
  pasangTema(localStorage.getItem("nulis:tema") || "gelap");
  ikat();
  await renderRak();
  await perbaruiInfoSimpanan();

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

mulai();

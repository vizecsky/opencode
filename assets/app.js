/* Logika halaman: render, cari, saring, urut, tandai, tema.
   Tanpa dependensi. Semua keadaan disimpan di URL / localStorage. */

const KATEGORI = [
  { id: "semua", label: "Semua" },
  { id: "dev", label: "Dev & Tools" },
  { id: "belajar", label: "Belajar" },
  { id: "desain", label: "Desain" },
  { id: "ai", label: "AI" },
  { id: "produktivitas", label: "Produktivitas" },
  { id: "baca", label: "Baca & Referensi" },
  { id: "utilitas", label: "Utilitas" },
];

const kisi = document.getElementById("kisi");
const chips = document.getElementById("chips");
const inputCari = document.getElementById("cari");
const pilihUrut = document.getElementById("urut");
const hitung = document.getElementById("hitung");
const kosong = document.getElementById("kosong");
const toast = document.getElementById("toast");

const KUNCI_TANDAI = "ruangtautan:tandai";
const KUNCI_TEMA = "ruangtautan:tema";

const keadaan = {
  cari: "",
  kategori: "semua",
  urut: "baru",
  tandai: new Set(bacaTandai()),
};

/* ---------- Penyimpanan ---------- */
function bacaTandai() {
  try {
    return JSON.parse(localStorage.getItem(KUNCI_TANDAI) || "[]");
  } catch {
    return [];
  }
}

function simpanTandai() {
  localStorage.setItem(KUNCI_TANDAI, JSON.stringify([...keadaan.tandai]));
  document.getElementById("jumlah-tandai").textContent = keadaan.tandai.length;
}

/* ---------- URL ---------- */
function bacaUrl() {
  const p = new URLSearchParams(location.search);
  if (p.get("q")) keadaan.cari = p.get("q");
  if (p.get("k") && KATEGORI.some((k) => k.id === p.get("k"))) keadaan.kategori = p.get("k");
  if (["baru", "az", "za"].includes(p.get("u"))) keadaan.urut = p.get("u");
}

function tulisUrl() {
  const p = new URLSearchParams();
  if (keadaan.cari) p.set("q", keadaan.cari);
  if (keadaan.kategori !== "semua") p.set("k", keadaan.kategori);
  if (keadaan.urut !== "baru") p.set("u", keadaan.urut);
  const s = p.toString();
  history.replaceState(null, "", s ? `?${s}` : location.pathname);
}

/* ---------- Tema ---------- */
function pasangTema(t) {
  document.documentElement.dataset.theme = t;
  const tombol = document.getElementById("tema");
  const gelap = t === "dark";
  tombol.textContent = gelap ? "◐" : "◑";
  tombol.setAttribute("aria-label", gelap ? "Ganti ke tema terang" : "Ganti ke tema gelap");
  localStorage.setItem(KUNCI_TEMA, t);
}

/* ---------- Bantuan ---------- */
function hostDari(url) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function ikonDari(url) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostDari(url))}&sz=64`;
}

let waktuToast;
function tampilPesan(teks) {
  toast.textContent = teks;
  toast.classList.add("is-on");
  clearTimeout(waktuToast);
  waktuToast = setTimeout(() => toast.classList.remove("is-on"), 1600);
}

/* ---------- Saring ---------- */
function saring() {
  const kunci = keadaan.cari.trim().toLowerCase();

  let hasil = SITES.filter((s) => {
    if (keadaan.kategori !== "semua" && s.category !== keadaan.kategori) return false;
    if (!kunci) return true;
    const bak = `${s.name} ${s.desc} ${s.tags.join(" ")} ${s.category}`.toLowerCase();
    return kunci.split(/\s+/).every((kata) => bak.includes(kata));
  });

  if (keadaan.urut === "az") hasil.sort((a, b) => a.name.localeCompare(b.name, "id"));
  if (keadaan.urut === "za") hasil.sort((a, b) => b.name.localeCompare(a.name, "id"));
  if (keadaan.urut === "baru") hasil = hasil.slice().reverse();

  return hasil;
}

/* ---------- Render ---------- */
function kartu(s) {
  const el = document.createElement("article");
  el.className = "card";

  const ditandai = keadaan.tandai.has(s.url);

  el.innerHTML = `
    <button class="card__star" type="button" aria-pressed="${ditandai}"
            aria-label="Tandai ${s.name}" title="Tandai">${ditandai ? "★" : "☆"}</button>
    <div class="card__head">
      <img class="card__icon" src="${ikonDari(s.url)}" alt="" width="34" height="34" loading="lazy" />
      <div>
        <h3 class="card__name">${s.name}</h3>
        <span class="card__host">${hostDari(s.url)}</span>
      </div>
    </div>
    <p class="card__desc">${s.desc}</p>
    <div class="card__tags">${s.tags.map((t) => `<span class="card__tag">${t}</span>`).join("")}</div>
    <a class="card__link" href="${s.url}" target="_blank" rel="noopener noreferrer">
      <span class="sr">Buka ${s.name} di tab baru</span>
    </a>
  `;

  el.querySelector(".card__star").addEventListener("click", () => {
    if (keadaan.tandai.has(s.url)) {
      keadaan.tandai.delete(s.url);
      tampilPesan(`Batal menandai ${s.name}`);
    } else {
      keadaan.tandai.add(s.url);
      tampilPesan(`${s.name} ditandai`);
    }
    simpanTandai();
    render();
  });

  return el;
}

function render() {
  const hasil = saring();

  kisi.replaceChildren(...hasil.map(kartu));
  hitung.textContent = `${hasil.length} dari ${SITES.length} situs`;
  kosong.hidden = hasil.length > 0;

  for (const c of chips.children) {
    c.setAttribute("aria-pressed", String(c.dataset.kategori === keadaan.kategori));
  }
  document.getElementById("total").textContent = SITES.length;

  tulisUrl();
}

/* ---------- Bootstrap ---------- */
function bangunChips() {
  for (const k of KATEGORI) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.kategori = k.id;
    b.textContent = k.label;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      keadaan.kategori = k.id;
      render();
    });
    chips.append(b);
  }
}

function mulai() {
  bacaUrl();
  bangunChips();

  pasangTema(localStorage.getItem(KUNCI_TEMA) || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"));

  inputCari.value = keadaan.cari;
  pilihUrut.value = keadaan.urut;
  document.getElementById("jumlah-tandai").textContent = keadaan.tandai.size;
  document.getElementById("tahun").textContent = new Date().getFullYear();

  inputCari.addEventListener("input", () => {
    keadaan.cari = inputCari.value;
    render();
  });

  pilihUrut.addEventListener("change", () => {
    keadaan.urut = pilihUrut.value;
    render();
  });

  document.getElementById("tema").addEventListener("click", () => {
    pasangTema(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });

  document.getElementById("reset").addEventListener("click", () => {
    keadaan.cari = "";
    keadaan.kategori = "semua";
    inputCari.value = "";
    render();
    inputCari.focus();
    tampilPesan("Filter dibersihkan");
  });

  document.addEventListener("keydown", (e) => {
    const diInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
    if (e.key === "/" && !diInput) {
      e.preventDefault();
      inputCari.focus();
    }
    if (e.key === "Escape") {
      keadaan.cari = "";
      inputCari.value = "";
      render();
    }
  });

  render();
}

/* Kategori "semua" dimulai sebagai chip aktif pertama. */
mulai();

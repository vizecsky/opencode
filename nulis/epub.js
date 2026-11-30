/* Pembaca EPUB: membongkar berkas .epub di browser (tanpa server).
   Memakai JSZip (vendor/jszip.min.js) untuk membaca arsip.

   Hasil: { judul, penulis, bahasa, sampul, bab: [{ judul, isi }] }
*/

const MIME_BACA = /xhtml|html|xml/;

function teksDari(dokumen) {
  const badan = dokumen.body;
  if (!badan) return "";

  badan.querySelectorAll("script, style, svg, math, nav[hidden]").forEach((n) => n.remove());
  // <br> jadi baris baru, elemen blok jadi paragraf.
  badan.querySelectorAll("br").forEach((n) => n.replaceWith("\n"));
  badan
    .querySelectorAll("p,div,h1,h2,h3,h4,h5,h6,li,blockquote,tr,section,article,header,footer,figcaption,pre,hr")
    .forEach((n) => n.append("\n\n"));

  return badan.textContent
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function judulDari(dokumen, cadangan) {
  // Utamakan judul di badan dokumen; <title> di kepala sering cuma kode bab.
  const calon = dokumen.body?.querySelector("h1, h2, h3") || dokumen.querySelector("title");
  const teks = calon?.textContent?.replace(/\s+/g, " ").trim();
  if (teks && teks.length <= 120) return teks;
  return cadangan;
}

function selesaikanJalur(dasar, relatif) {
  const bagian = (dasar + "/" + relatif).split("/");
  const tumpuk = [];
  for (const b of bagian) {
    if (b === "" || b === ".") continue;
    if (b === "..") tumpuk.pop();
    else tumpuk.push(b);
  }
  return tumpuk.join("/");
}

export async function bacaEpub(berkas, laporKemajuan = () => {}) {
  if (typeof JSZip === "undefined") throw new Error("Pustaka unzip belum siap");

  const zip = await JSZip.loadAsync(berkas.data ?? berkas);

  const wadah = await zip.file("META-INF/container.xml")?.async("string");
  if (!wadah) throw new Error("Bukan EPUB yang sah (container.xml tidak ada)");

  // DRM (Adobe/Apple) mengacak isi; tanpa dekripsi teksnya tidak terbaca.
  const enkripsi = await zip.file("META-INF/encryption.xml")?.async("string");
  if (enkripsi?.includes("EncryptedData")) {
    throw new Error("EPUB ber-DRM belum didukung");
  }

  const paketJalur = new DOMParser()
    .parseFromString(wadah, "application/xml")
    .querySelector("rootfile")
    ?.getAttribute("full-path");
  if (!paketJalur) throw new Error("EPUB tanpa rootfile");

  const paketTeks = await zip.file(paketJalur)?.async("string");
  if (!paketTeks) throw new Error("Paket OPF tidak terbaca");

  const opf = new DOMParser().parseFromString(paketTeks, "application/xml");
  const dasar = paketJalur.includes("/") ? paketJalur.slice(0, paketJalur.lastIndexOf("/")) : "";

  const teksNS = (nama) =>
    [...opf.getElementsByTagNameNS("*", nama)].map((e) => e.textContent.trim()).find(Boolean) || "";

  const judul = teksNS("title") || berkas.name.replace(/\.epub$/i, "");
  const penulis = teksNS("creator");
  const bahasa = teksNS("language") || "id";

  const item = new Map();
  for (const el of opf.querySelectorAll("manifest > item")) {
    item.set(el.getAttribute("id"), {
      jalur: el.getAttribute("href") || "",
      mime: el.getAttribute("media-type") || "",
      sifat: el.getAttribute("properties") || "",
    });
  }

  // Sampul: properti cover-image, atau meta name="cover".
  let sampul = "";
  const idSampul = [...opf.getElementsByTagNameNS("*", "meta")]
    .find((m) => m.getAttribute("name") === "cover")
    ?.getAttribute("content");
  const calonSampul = [...item.values()].find((i) => i.sifat.includes("cover-image")) ||
    (idSampul ? item.get(idSampul) : null);
  if (calonSampul?.jalur) {
    const f = zip.file(selesaikanJalur(dasar, calonSampul.jalur));
    if (f) {
      const b64 = await f.async("base64");
      sampul = `data:${calonSampul.mime || "image/jpeg"};base64,${b64}`;
    }
  }

  const urutan = [...opf.querySelectorAll("spine > itemref")]
    .map((el) => item.get(el.getAttribute("idref")))
    .filter((i) => i && MIME_BACA.test(i.mime) && !i.sifat.includes("nav"));

  const bab = [];
  for (let i = 0; i < urutan.length; i++) {
    const f = zip.file(selesaikanJalur(dasar, urutan[i].jalur));
    if (!f) continue;

    const teks = await f.async("string");
    const dok = new DOMParser().parseFromString(teks, "text/html");
    const isi = teksDari(dok);
    if (!isi) continue;

    const judulBab = judulDari(dok, `Bab ${bab.length + 1}`);
    // Buang judul yang terulang di awal isi, karena judul sudah ditampilkan sendiri.
    const bersih = isi.startsWith(judulBab) ? isi.slice(judulBab.length).trim() : isi;

    bab.push({ judul: judulBab, isi: bersih });
    laporKemajuan((i + 1) / urutan.length);
  }

  if (!bab.length) throw new Error("Tidak ada teks yang bisa diambil");

  return { judul: judul.slice(0, 120), penulis: penulis.slice(0, 60), bahasa, sampul, bab };
}

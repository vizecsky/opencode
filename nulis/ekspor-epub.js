/* Penulis EPUB: mengubah novel di perangkat menjadi berkas .epub.
   Hasilnya bisa dibuka di aplikasi pembaca lain (Calibre, Apple Books, KOReader).

   Hanya memakai JSZip yang sudah dibundel, jadi tetap jalan offline. */

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

const aman = (teks) => String(teks ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

const slug = (teks, cadangan) => {
  const s = String(teks || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 40);
  return s || cadangan;
};

function halaman(judul, isi, bahasa = "id") {
  return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${aman(bahasa)}" lang="${aman(bahasa)}">
<head><meta charset="utf-8"/><title>${aman(judul)}</title>
<link rel="stylesheet" type="text/css" href="gaya.css"/></head>
<body>${isi}</body>
</html>`;
}

function paragraf(teks) {
  return String(teks || "")
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${aman(p).replace(/\n/g, "<br/>")}</p>`)
    .join("\n");
}

function dataUrlKeBiner(dataUrl) {
  const pisah = dataUrl.indexOf(",");
  if (pisah < 0) return null;
  const kepala = dataUrl.slice(0, pisah);
  const isi = dataUrl.slice(pisah + 1);
  const mime = /data:([^;]+)/.exec(kepala)?.[1] || "image/jpeg";
  const biner = kepala.includes("base64") ? atob(isi) : decodeURIComponent(isi);
  const bytes = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i++) bytes[i] = biner.charCodeAt(i);
  return { mime, bytes, ekstensi: mime.split("/")[1].replace("jpeg", "jpg") };
}

const GAYA = `body { margin: 0; padding: 1.2em; font-family: Georgia, "Times New Roman", serif; line-height: 1.7; }
h1 { font-size: 1.5em; line-height: 1.25; margin: 0 0 1.2em; }
p { margin: 0 0 0.85em; text-indent: 1.4em; }
p:first-of-type { text-indent: 0; }
.sampul { margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; height: 100%; }
.sampul img { max-width: 100%; max-height: 100%; }
nav ol { padding-left: 1.2em; }
nav li { margin: 0.25em 0; }
.kepala { margin-bottom: 1.5em; }`;

/* Hasil: Blob berisi EPUB. Melempar error bila novel kosong. */
export async function buatEpub(novel, bab) {
  if (!novel?.judul) throw new Error("Novel belum punya judul");
  if (!bab?.length) throw new Error("Novel belum punya bab");

  const zip = new JSZip();
  // "mimetype" wajib berkas pertama dan tanpa kompresi.
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  zip.file("META-INF/container.xml", `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/isi.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`);

  const id = `urn:uuid:${crypto.randomUUID()}`;
  const bahasa = novel.bahasa || "id";
  const berkasBab = [];
  const daftarIsi = [];

  for (let i = 0; i < bab.length; i++) {
    const b = bab[i];
    const nama = `bab-${String(i + 1).padStart(3, "0")}-${slug(b.judul, `bab-${i + 1}`)}.xhtml`;
    const judul = b.judul || `Bab ${i + 1}`;
    zip.file(
      `OEBPS/${nama}`,
      halaman(
        judul,
        `<h1>${aman(judul)}</h1>\n${paragraf(b.isi) || "<p>(bab kosong)</p>"}`,
        bahasa
      )
    );
    berkasBab.push(nama);
    daftarIsi.push({ nama, judul });
  }

  // Sampul, kalau ada.
  let itemSampul = "";
  let halamanSampul = "";
  const binerSampul = novel.sampul ? dataUrlKeBiner(novel.sampul) : null;
  if (binerSampul) {
    const namaGambar = `sampul.${binerSampul.ekstensi}`;
    zip.file(`OEBPS/${namaGambar}`, binerSampul.bytes);
    itemSampul =
      `<item id="sampul-gambar" href="${namaGambar}" media-type="${binerSampul.mime}" properties="cover-image"/>`;
    zip.file(
      "OEBPS/sampul.xhtml",
      halaman(novel.judul, `<div class="sampul"><img src="${namaGambar}" alt="${aman(novel.judul)}"/></div>`, bahasa)
    );
    halamanSampul = `<item id="sampul" href="sampul.xhtml" media-type="application/xhtml+xml" properties="svg"/>`;
  }

  zip.file("OEBPS/gaya.css", GAYA);

  zip.file(
    "OEBPS/nav.xhtml",
    halaman(
      "Daftar isi",
      `<nav epub:type="toc" id="toc"><h1>Daftar isi</h1><ol>${daftarIsi
        .map((d) => `<li><a href="${d.nama}">${aman(d.judul)}</a></li>`)
        .join("")}</ol></nav>`,
      bahasa
    )
  );

  const manifestBab = berkasBab
    .map((n, i) => `<item id="bab-${i + 1}" href="${n}" media-type="application/xhtml+xml"/>`)
    .join("\n    ");

  const spine = [
    ...(halamanSampul ? ['<itemref idref="sampul" linear="yes"/>'] : []),
    ...berkasBab.map((_, i) => `<itemref idref="bab-${i + 1}"/>`),
  ].join("\n    ");

  zip.file(
    "OEBPS/isi.opf",
    `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="buku-id" xml:lang="${aman(bahasa)}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="buku-id">${aman(id)}</dc:identifier>
    <dc:title>${aman(novel.judul)}</dc:title>
    <dc:language>${aman(bahasa)}</dc:language>
    <dc:creator>${aman(novel.penulis || "Tanpa nama")}</dc:creator>
    <dc:description>${aman(novel.sinopsis || "")}</dc:description>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="gaya" href="gaya.css" media-type="text/css"/>
    ${itemSampul}
    ${halamanSampul}
    ${manifestBab}
  </manifest>
  <spine>
    ${spine}
  </spine>
</package>`
  );

  return zip.generateAsync({ type: "blob", mimeType: "application/epub+zip", compression: "DEFLATE" });
}

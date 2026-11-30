// Daftar situs. Tambah entri baru di sini, format:
// { name, url, desc, category, tags: [] }
// category harus salah satu nilai di CATEGORIES (lihat app.js).

const SITES = [
  // --- Dev & Tools ---
  { name: "GitHub", url: "https://github.com", desc: "Hosting repo Git, kolaborasi kode, dan CI/CD.", category: "dev", tags: ["git", "kode"] },
  { name: "MDN Web Docs", url: "https://developer.mozilla.org", desc: "Referensi resmi HTML, CSS, dan JavaScript.", category: "dev", tags: ["web", "dokumentasi"] },
  { name: "Stack Overflow", url: "https://stackoverflow.com", desc: "Tanya jawab masalah pemrograman.", category: "dev", tags: ["forum", "qna"] },
  { name: "Can I Use", url: "https://caniuse.com", desc: "Cek dukungan browser untuk fitur web.", category: "dev", tags: ["kompatibilitas"] },
  { name: "Regex101", url: "https://regex101.com", desc: "Uji dan jelaskan ekspresi reguler langkah demi langkah.", category: "dev", tags: ["regex"] },
  { name: "DevDocs", url: "https://devdocs.io", desc: "Kumpulan dokumentasi API berbagai bahasa, satu tempat.", category: "dev", tags: ["dokumentasi"] },
  { name: "JSON Formatter", url: "https://jsonformatter.org", desc: "Rapikan dan validasi JSON.", category: "dev", tags: ["json"] },
  { name: "CyberChef", url: "https://gchq.github.io/CyberChef", desc: "Encode, decode, hash, dan olah data di browser.", category: "dev", tags: ["encoding"] },

  // --- Belajar ---
  { name: "freeCodeCamp", url: "https://www.freecodecamp.org", desc: "Kurikulum coding gratis dengan sertifikasi.", category: "belajar", tags: ["kursus", "gratis"] },
  { name: "The Odin Project", url: "https://www.theodinproject.com", desc: "Jalur belajar web development berbasis proyek.", category: "belajar", tags: ["kursus"] },
  { name: "roadmap.sh", url: "https://roadmap.sh", desc: "Peta jalan belajar per peran teknologi.", category: "belajar", tags: ["roadmap"] },
  { name: "Khan Academy", url: "https://www.khanacademy.org", desc: "Materi matematika, sains, dan lainnya gratis.", category: "belajar", tags: ["matematika"] },
  { name: "Coursera", url: "https://www.coursera.org", desc: "Kursus universitas dan industri, sebagian gratis.", category: "belajar", tags: ["kursus"] },
  { name: "Wikibooks", url: "https://id.wikibooks.org", desc: "Buku teks bebas berbahasa Indonesia.", category: "belajar", tags: ["buku"] },
  { name: "Duolingo", url: "https://www.duolingo.com", desc: "Belajar bahasa asing dengan latihan harian.", category: "belajar", tags: ["bahasa"] },
  { name: "Exercism", url: "https://exercism.org", desc: "Latihan kode dengan review dari mentor.", category: "belajar", tags: ["latihan"] },

  // --- Desain ---
  { name: "Figma", url: "https://www.figma.com", desc: "Desain antarmuka dan prototipe kolaboratif.", category: "desain", tags: ["ui", "prototipe"] },
  { name: "Coolors", url: "https://coolors.co", desc: "Pembuat palet warna cepat.", category: "desain", tags: ["warna"] },
  { name: "Unsplash", url: "https://unsplash.com", desc: "Foto gratis berlisensi bebas pakai.", category: "desain", tags: ["foto", "stok"] },
  { name: "Google Fonts", url: "https://fonts.google.com", desc: "Font gratis untuk web dan cetak.", category: "desain", tags: ["font"] },
  { name: "Dribbble", url: "https://dribbble.com", desc: "Inspirasi desain dari desainer seluruh dunia.", category: "desain", tags: ["inspirasi"] },
  { name: "Heroicons", url: "https://heroicons.com", desc: "Set ikon SVG rapi dan konsisten.", category: "desain", tags: ["ikon", "svg"] },

  // --- AI ---
  { name: "ChatGPT", url: "https://chatgpt.com", desc: "Asisten AI untuk menulis, belajar, dan coding.", category: "ai", tags: ["chatbot"] },
  { name: "Claude", url: "https://claude.ai", desc: "Asisten AI dengan konteks panjang.", category: "ai", tags: ["chatbot"] },
  { name: "Hugging Face", url: "https://huggingface.co", desc: "Model, dataset, dan demo machine learning.", category: "ai", tags: ["model"] },
  { name: "Perplexity", url: "https://www.perplexity.ai", desc: "Mesin jawab dengan rujukan sumber.", category: "ai", tags: ["riset"] },
  { name: "Suno", url: "https://suno.com", desc: "Buat lagu dari teks.", category: "ai", tags: ["musik"] },
  { name: "Remove.bg", url: "https://www.remove.bg", desc: "Hapus latar belakang gambar otomatis.", category: "ai", tags: ["gambar"] },

  // --- Produktivitas ---
  { name: "Notion", url: "https://www.notion.so", desc: "Catatan, basis data, dan wiki dalam satu tempat.", category: "produktivitas", tags: ["catatan"] },
  { name: "Obsidian", url: "https://obsidian.md", desc: "Catatan Markdown lokal yang saling terhubung.", category: "produktivitas", tags: ["catatan", "lokal"] },
  { name: "Trello", url: "https://trello.com", desc: "Papan kanban untuk mengatur tugas.", category: "produktivitas", tags: ["tugas"] },
  { name: "Excalidraw", url: "https://excalidraw.com", desc: "Papan gambar sketsa untuk diagram cepat.", category: "produktivitas", tags: ["diagram"] },
  { name: "Toggl Track", url: "https://toggl.com/track", desc: "Catat waktu kerja per proyek.", category: "produktivitas", tags: ["waktu"] },
  { name: "Pomofocus", url: "https://pomofocus.io", desc: "Timer Pomodoro sederhana di browser.", category: "produktivitas", tags: ["fokus"] },

  // --- Baca & Referensi ---
  { name: "Wikipedia", url: "https://id.wikipedia.org", desc: "Ensiklopedia bebas.", category: "baca", tags: ["ensiklopedia"] },
  { name: "Internet Archive", url: "https://archive.org", desc: "Arsip situs, buku, audio, dan video.", category: "baca", tags: ["arsip"] },
  { name: "Project Gutenberg", url: "https://www.gutenberg.org", desc: "Puluhan ribu buku domain publik gratis.", category: "baca", tags: ["buku"] },
  { name: "Fenrir Realm", url: "https://fenrirealm.com", desc: "Platform baca novel web komunitas.", category: "baca", tags: ["novel"] },
  { name: "Hacker News", url: "https://news.ycombinator.com", desc: "Diskusi teknologi dan startup.", category: "baca", tags: ["berita"] },
  { name: "arXiv", url: "https://arxiv.org", desc: "Preprint makalah ilmiah.", category: "baca", tags: ["riset"] },

  // --- Utilitas ---
  { name: "Speedtest", url: "https://www.speedtest.net", desc: "Uji kecepatan koneksi internet.", category: "utilitas", tags: ["jaringan"] },
  { name: "Have I Been Pwned", url: "https://haveibeenpwned.com", desc: "Cek email bocor di kebocoran data.", category: "utilitas", tags: ["keamanan"] },
  { name: "VirusTotal", url: "https://www.virustotal.com", desc: "Pindai file atau URL dengan banyak antivirus.", category: "utilitas", tags: ["keamanan"] },
  { name: "TinyPNG", url: "https://tinypng.com", desc: "Perkecil ukuran gambar PNG dan JPEG.", category: "utilitas", tags: ["gambar"] },
  { name: "Squoosh", url: "https://squoosh.app", desc: "Kompres gambar dengan perbandingan langsung.", category: "utilitas", tags: ["gambar"] },
  { name: "Wormhole", url: "https://wormhole.app", desc: "Kirim file besar dengan tautan kedaluwarsa.", category: "utilitas", tags: ["file"] },
];

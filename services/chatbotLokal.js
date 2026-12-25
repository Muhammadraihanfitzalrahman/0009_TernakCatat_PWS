// Chatbot berbasis kata kunci. Semua angka dibaca langsung dari database, tanpa layanan luar.
const db = require('../models');
const { buatLaporan } = require('./laporanService');
const { NAMA_BULAN, bulanIni, geserBulan, tampilTanggal } = require('../utils/tanggal');
const kategoriStatus = require('../utils/statusKesehatan');

const STOK_MENIPIS_KG = 100;
const MAKS_BARIS = 10;

const rupiah = (n) => `${n < 0 ? '-' : ''}Rp ${Math.abs(Math.round(n)).toLocaleString('id-ID')}`;
const angka = (n) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
const daftar = (list, baris) => {
  const teks = list.slice(0, MAKS_BARIS).map((item) => `- ${baris(item)}`);
  if (list.length > MAKS_BARIS) teks.push(`- dan ${list.length - MAKS_BARIS} data lainnya`);
  return teks.join('\n');
};
const barisTernak = (t) => `${t.kode} · ${t.jenis}, ${t.umurBulan} bulan, ${angka(t.beratKg)} kg (${t.statusKesehatan})`;

const KHUSUS_ADMIN = 'Maaf, data produksi, penjualan, dan keuangan hanya bisa dilihat oleh Admin. '
  + 'Saya bisa membantu soal ternak dan pakan.';

/** Membaca bulan dari pertanyaan: "bulan lalu", "november", "november 2025". */
function bacaBulan(teks) {
  const sekarang = bulanIni();
  if (/bulan (lalu|kemarin|sebelumnya)/.test(teks)) return geserBulan(sekarang, -1);
  const index = NAMA_BULAN.findIndex((nama) => new RegExp(`\\b${nama.toLowerCase()}\\b`).test(teks));
  if (index < 0) return sekarang;
  const mm = String(index + 1).padStart(2, '0');
  const tahun = teks.match(/\b(20\d{2})\b/)?.[1];
  if (tahun) return `${tahun}-${mm}`;
  // Tanpa tahun: ambil bulan terdekat yang sudah lewat.
  const tahunIni = sekarang.slice(0, 4);
  return `${tahunIni}-${mm}` <= sekarang ? `${tahunIni}-${mm}` : `${tahunIni - 1}-${mm}`;
}

function bantuan(user) {
  const contoh = ['Berapa jumlah ternak saya?', 'Ternak mana yang sakit?', 'Cek DOM-001', 'Stok pakan apa yang menipis?'];
  if (user.role === 'admin') contoh.push('Berapa laba bulan ini?', 'Penjualan bulan lalu', 'Hasil produksi bulan ini');
  return `Saya bisa menjawab dari data peternakan Anda. Coba tanyakan:\n${contoh.map((c) => `- ${c}`).join('\n')}`;
}

async function cariKode(teks) {
  const kode = teks.match(/\b([a-z]{2,5})[- ]?(\d{2,5})\b/);
  if (!kode) return null;
  const nama = `${kode[1]}-${kode[2]}`.toUpperCase();
  const t = await db.Ternak.findOne({
    where: db.sequelize.where(db.sequelize.fn('upper', db.sequelize.col('Ternak.kode')), nama), include: ['pakan']
  });
  // "bulan 2026" juga cocok dengan pola di atas; anggap kode hanya jika ditulis dengan tanda hubung.
  if (!t) return teks.includes(nama.toLowerCase()) ? `Ternak dengan kode ${nama} tidak ditemukan.` : null;
  const pakan = t.pakan.map((p) => p.namaPakan).join(', ') || 'belum dicatat';
  return `**${t.kode}**\n- Jenis: ${t.jenis}\n- Umur: ${t.umurBulan} bulan\n- Berat: ${angka(t.beratKg)} kg\n`
    + `- Kesehatan: ${t.statusKesehatan}\n- Pakan: ${pakan}`;
}

async function jawabKeuangan(teks) {
  const l = await buatLaporan(bacaBulan(teks));
  return `**Keuangan ${l.namaBulan}**\n- Pemasukan: ${rupiah(l.totalPemasukan)} (${l.jumlahTransaksi} transaksi)\n`
    + `- Pembelian pakan: ${rupiah(l.totalPengeluaranPakan)} (${l.jumlahPembelianPakan} catatan)\n`
    + `- ${l.labaRugi < 0 ? 'Rugi' : 'Laba'}: ${rupiah(Math.abs(l.labaRugi))}`;
}

async function jawabPenjualan(teks) {
  const bulan = bacaBulan(teks);
  const l = await buatLaporan(bulan);
  if (!l.jumlahTransaksi) return `Belum ada penjualan pada ${l.namaBulan}.`;
  if (/pembeli|siapa|terakhir|terbaru/.test(teks)) {
    const { Op } = db.Sequelize;
    const list = await db.Penjualan.findAll({
      where: { tanggal: { [Op.gte]: `${bulan}-01`, [Op.lt]: `${geserBulan(bulan, 1)}-01` } },
      order: [['tanggal', 'DESC'], ['id', 'DESC']]
    });
    return `**Penjualan ${l.namaBulan}, terbaru lebih dulu**\n${daftar(list, (p) =>
      `${tampilTanggal(p.tanggal)}: ${p.itemDijual} ke ${p.pembeli}, ${rupiah(p.totalHarga)}`)}`;
  }
  return `**Penjualan ${l.namaBulan}**\nTotal ${rupiah(l.totalPemasukan)} dari ${l.jumlahTransaksi} transaksi:\n`
    + daftar(l.rincianPenjualan, (r) => `${r.nama}: ${rupiah(r.nilai)}`);
}

async function jawabProduksi(teks) {
  const l = await buatLaporan(bacaBulan(teks));
  if (!l.rincianProduksi.length) return `Belum ada catatan produksi pada ${l.namaBulan}.`;
  return `**Produksi ${l.namaBulan}**\n${daftar(l.rincianProduksi, (r) =>
    `${r.nama}: ${angka(r.nilai)} ${r.keterangan} (${r.jumlahCatatan} catatan)`)}`;
}

async function jawabPakan(teks) {
  const semua = await db.Pakan.findAll({ order: [['stokKg', 'ASC']] });
  if (!semua.length) return 'Belum ada data pakan.';
  const baris = (p) => `${p.namaPakan} (${p.jenisPakan}): ${angka(p.stokKg)} kg, ${rupiah(p.hargaPerKg)}/kg`;
  if (/menipis|habis|kurang|sedikit|kritis/.test(teks)) {
    const tipis = semua.filter((p) => p.stokKg < STOK_MENIPIS_KG);
    if (tipis.length) return `**Stok pakan di bawah ${STOK_MENIPIS_KG} kg**\n${daftar(tipis, baris)}`;
    return `Tidak ada pakan di bawah ${STOK_MENIPIS_KG} kg. Stok paling sedikit:\n${daftar(semua.slice(0, 1), baris)}`;
  }
  const total = semua.reduce((n, p) => n + p.stokKg, 0);
  return `**Stok pakan: ${angka(total)} kg dari ${semua.length} catatan**\n${daftar(semua, baris)}`;
}

async function jawabTernak(teks) {
  let list = await db.Ternak.findAll({ order: [['kode', 'ASC']] });
  if (!list.length) return 'Belum ada data ternak.';

  // Saring per hewan, misalnya "sapi" atau "domba garut".
  const hewan = [...new Set(list.map((t) => t.jenis.toLowerCase().split(' ')[0]))].find((j) => teks.includes(j));
  const sebutan = hewan || 'ternak';
  if (hewan) list = list.filter((t) => t.jenis.toLowerCase().startsWith(hewan));

  const saring = (kategori) => list.filter((t) => kategori.includes(kategoriStatus(t.statusKesehatan)));
  if (/sakit|kritis|perhatian|tidak sehat|darurat|kurang sehat/.test(teks)) {
    const sakit = saring(['Kritis', 'Perhatian']);
    if (!sakit.length) return `Semua ${sebutan} tercatat sehat.`;
    return `**${sakit.length} ${sebutan} perlu ditangani**\n${daftar(sakit, barisTernak)}\n`
      + 'Untuk ternak berstatus kritis, segera hubungi dokter hewan.';
  }
  if (/\bsehat\b/.test(teks)) {
    const sehat = saring(['Sehat']);
    return sehat.length ? `**${sehat.length} ${sebutan} sehat**\n${daftar(sehat, barisTernak)}` : `Tidak ada ${sebutan} berstatus sehat.`;
  }

  const urutan = [
    [/terberat|paling (berat|besar|gemuk)/, 'Paling berat', (a, b) => b.beratKg - a.beratKg],
    [/teringan|paling (ringan|kecil|kurus)/, 'Paling ringan', (a, b) => a.beratKg - b.beratKg],
    [/tertua|paling tua/, 'Paling tua', (a, b) => b.umurBulan - a.umurBulan],
    [/termuda|paling muda/, 'Paling muda', (a, b) => a.umurBulan - b.umurBulan]
  ].find(([pola]) => pola.test(teks));
  if (urutan) return `**${urutan[1]}**\n${daftar([...list].sort(urutan[2]).slice(0, 1), barisTernak)}`;

  if (/berat|bobot/.test(teks)) {
    const total = list.reduce((n, t) => n + t.beratKg, 0);
    return `Rata-rata berat ${sebutan}: **${angka(total / list.length)} kg** dari ${list.length} ekor.`;
  }
  return `**Ada ${list.length} ekor ${sebutan}**\n${daftar(list, barisTernak)}`;
}

// Urutan penting: aturan paling atas diperiksa lebih dulu.
const ATURAN = [
  { pola: /\b(laba|rugi|untung|keuntungan|kerugian|keuangan|laporan|pemasukan|pengeluaran|biaya)\b/, jawab: jawabKeuangan, admin: true },
  { pola: /\b(jual|penjualan|terjual|dijual|pembeli|omzet|omset|transaksi|pendapatan)\b/, jawab: jawabPenjualan, admin: true },
  { pola: /\b(produksi|susu|telur|hasil|panen)\b/, jawab: jawabProduksi, admin: true },
  { pola: /\b(pakan|stok|konsentrat|hijauan|rumput|makanan)\b/, jawab: jawabPakan },
  { pola: /\b(ternak|hewan|sapi|kambing|domba|ayam|kerbau|ekor|kandang|sakit|sehat|kritis|berat|bobot|terberat|teringan|tertua|termuda)\b/, jawab: jawabTernak }
];

async function jawabLokal(pesan, user) {
  const teks = pesan.toLowerCase().replace(/\s+/g, ' ');

  const infoKode = await cariKode(teks);
  if (infoKode) return infoKode;

  const aturan = ATURAN.find(({ pola }) => pola.test(teks));
  if (aturan) return aturan.admin && user.role !== 'admin' ? KHUSUS_ADMIN : aturan.jawab(teks);

  if (/\b(terima ?kasih|makasih|thanks)\b/.test(teks)) return 'Sama-sama. Semoga ternaknya sehat selalu.';
  if (/\b(halo|hai|hi|hello|assalamualaikum|pagi|siang|sore|malam|bantu|bantuan|help|bisa apa)\b/.test(teks)) {
    return `Halo, ${user.nama}. ${bantuan(user)}`;
  }
  return `Maaf, saya belum paham pertanyaan itu. ${bantuan(user)}`;
}

module.exports = { jawabLokal, bacaBulan };

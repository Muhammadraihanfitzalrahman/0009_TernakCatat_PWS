// Padanan TanggalUtil.kt dan BulanUtil di TernakCatat.
// Tanggal berupa teks "yyyy-MM-dd", bulan berupa teks "yyyy-MM".
const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus',
  'September', 'Oktober', 'November', 'Desember'];

// Server Vercel memakai UTC, jadi tanggal dihitung dengan zona waktu WIB.
const formatWib = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
});

const hariLalu = (n) => formatWib.format(new Date(Date.now() - n * 86400000));
const hariIni = () => hariLalu(0);
const bulanIni = () => hariIni().slice(0, 7);

/** geserBulan("2026-01", -1) -> "2025-12" */
function geserBulan(bulan, delta) {
  const [tahun, bln] = bulan.split('-').map(Number);
  const total = tahun * 12 + (bln - 1) + delta;
  return `${String(Math.floor(total / 12)).padStart(4, '0')}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** "2026-12" -> "Desember 2026" */
function tampilBulan(bulan) {
  const [tahun, bln] = bulan.split('-').map(Number);
  return `${NAMA_BULAN[bln - 1]} ${tahun}`;
}

/** "2026-12-05" -> "5 Desember 2026" */
const tampilTanggal = (tanggal) => `${Number(tanggal.slice(8))} ${tampilBulan(tanggal.slice(0, 7))}`;

module.exports = { NAMA_BULAN, hariIni, hariLalu, bulanIni, geserBulan, tampilBulan, tampilTanggal };

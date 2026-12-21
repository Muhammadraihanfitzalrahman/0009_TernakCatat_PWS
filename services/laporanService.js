// Padanan HitungLaporan di LaporanKeuangan.kt (TernakCatat).
const { Op } = require('sequelize');
const db = require('../models');
const { geserBulan, tampilBulan } = require('../utils/tanggal');

const jumlahkan = (list, nilai) => list.reduce((total, item) => total + nilai(item), 0);

/** Biaya satu pembelian pakan = stok dibeli (kg) x harga per kg. */
const biayaPakan = (p) => p.stokKg * p.hargaPerKg;

/** Mengelompokkan catatan lalu mengurutkan dari nilai terbesar. */
function rinci(list, kunci, buatBaris) {
  return [...Map.groupBy(list, kunci).values()].map(buatBaris).sort((a, b) => b.nilai - a.nilai);
}

function hitungLaporan(bulan, { pakan, produksi, penjualan }, jumlahBulanTren = 6) {
  const pada = (list, b) => list.filter((item) => item.tanggal.startsWith(`${b}-`));
  const jual = pada(penjualan, bulan);
  const beli = pada(pakan, bulan);
  const totalPemasukan = jumlahkan(jual, (p) => p.totalHarga);
  const totalPengeluaranPakan = jumlahkan(beli, biayaPakan);

  return {
    bulan,
    namaBulan: tampilBulan(bulan),
    totalPemasukan,
    jumlahTransaksi: jual.length,
    totalPengeluaranPakan,
    jumlahPembelianPakan: beli.length,
    labaRugi: totalPemasukan - totalPengeluaranPakan,
    rincianPenjualan: rinci(jual, (p) => p.itemDijual.trim(), (l) => ({
      nama: l[0].itemDijual.trim(), nilai: jumlahkan(l, (p) => p.totalHarga), jumlahCatatan: l.length
    })),
    rincianPakan: rinci(beli, (p) => p.namaPakan.trim(), (l) => ({
      nama: l[0].namaPakan.trim(), nilai: jumlahkan(l, biayaPakan), jumlahCatatan: l.length,
      keterangan: `${jumlahkan(l, (p) => p.stokKg)} kg`
    })),
    // Dipisah per satuan supaya "Liter" dan "Kg" tidak tercampur.
    rincianProduksi: rinci(pada(produksi, bulan), (p) => `${p.jenisProduk.trim()}|${p.satuan.trim()}`, (l) => ({
      nama: l[0].jenisProduk.trim(), nilai: jumlahkan(l, (p) => p.jumlah), jumlahCatatan: l.length,
      keterangan: l[0].satuan.trim()
    })),
    tren: Array.from({ length: jumlahBulanTren }, (_, i) => {
      const b = geserBulan(bulan, i - jumlahBulanTren + 1);
      const pemasukan = jumlahkan(pada(penjualan, b), (p) => p.totalHarga);
      const pengeluaran = jumlahkan(pada(pakan, b), biayaPakan);
      return { bulan: b, pemasukan, pengeluaran, laba: pemasukan - pengeluaran };
    })
  };
}

async function buatLaporan(bulan) {
  const where = {
    tanggal: { [Op.gte]: `${geserBulan(bulan, -5)}-01`, [Op.lt]: `${geserBulan(bulan, 1)}-01` }
  };
  const [pakan, produksi, penjualan] = await Promise.all(
    [db.Pakan, db.Produksi, db.Penjualan].map((model) => model.findAll({ where, raw: true }))
  );
  return hitungLaporan(bulan, { pakan, produksi, penjualan });
}

module.exports = { hitungLaporan, buatLaporan };

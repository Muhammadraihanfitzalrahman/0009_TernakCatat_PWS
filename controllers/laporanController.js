const db = require('../models');
const { buatLaporan } = require('../services/laporanService');
const { bulanIni } = require('../utils/tanggal');
const kategoriStatus = require('../utils/statusKesehatan');

async function keuangan(req, res) {
  const data = await buatLaporan(req.filter.bulan || bulanIni());
  res.json({ success: true, message: 'Laporan keuangan berhasil dibuat.', data });
}

// Ringkasan kondisi ternak untuk beranda, boleh dibuka semua role.
async function ringkasan(req, res) {
  const [ternak, jenisPakan, totalStok] = await Promise.all([
    db.Ternak.findAll({ attributes: ['statusKesehatan'], raw: true }), db.Pakan.count(), db.Pakan.sum('stokKg')
  ]);
  const status = { Sehat: 0, Perhatian: 0, Kritis: 0 };
  ternak.forEach((t) => { status[kategoriStatus(t.statusKesehatan)] += 1; });
  res.json({
    success: true,
    message: 'Ringkasan berhasil diambil.',
    data: { jumlahTernak: ternak.length, status, jumlahPakan: jenisPakan, totalStokPakanKg: totalStok || 0 }
  });
}

// Padanan deleteAllData() di RepositoriTernak.kt. Akun user tidak ikut terhapus.
async function hapusSemuaData(req, res) {
  await db.sequelize.transaction(async (transaction) => {
    for (const model of [db.Penjualan, db.Produksi, db.Pakan, db.Ternak]) {
      await model.destroy({ where: {}, transaction });
    }
  });
  res.json({ success: true, message: 'Semua data peternakan berhasil dihapus.' });
}

module.exports = { keuangan, ringkasan, hapusSemuaData };

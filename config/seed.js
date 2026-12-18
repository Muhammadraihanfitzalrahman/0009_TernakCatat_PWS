// Mengisi akun awal dan data contoh. Data contoh sama dengan populateDatabase() di TernakCatat.
const bcrypt = require('bcrypt');
const connectDatabase = require('./db');
const db = require('../models');
const { hariLalu } = require('../utils/tanggal');

async function buatAkun(email, password, nama, role) {
  if (!email || !password) return console.log(`Akun ${role} dilewati: email/password belum diisi di .env`);
  if (password.length < 6) throw new Error(`Password akun ${role} minimal 6 karakter.`);
  const [, baru] = await db.User.findOrCreate({
    where: { email: email.trim().toLowerCase() },
    defaults: { nama, role, password: await bcrypt.hash(password, 10) }
  });
  console.log(`Akun ${role} ${baru ? 'dibuat' : 'sudah ada, tidak diubah'}.`);
}

async function isiDataContoh() {
  if (await db.Ternak.count()) return console.log('Data ternak sudah ada, data contoh dilewati.');
  const admin = await db.User.findOne({ where: { role: 'admin' } });
  const userId = admin ? admin.id : null;

  const ternak = await db.Ternak.bulkCreate([
    { kode: 'DOM-001', jenis: 'Domba Garut', umurBulan: 8, beratKg: 45, statusKesehatan: 'Sehat', userId },
    { kode: 'SPI-002', jenis: 'Sapi Limosin', umurBulan: 18, beratKg: 320, statusKesehatan: 'Sehat', userId },
    { kode: 'KMB-003', jenis: 'Kambing Etawa', umurBulan: 12, beratKg: 60, statusKesehatan: 'Perlu Perhatian', userId },
    { kode: 'DOM-004', jenis: 'Domba Texel', umurBulan: 6, beratKg: 35, statusKesehatan: 'Sehat', userId },
    { kode: 'SPI-005', jenis: 'Sapi Simental', umurBulan: 24, beratKg: 450, statusKesehatan: 'Kritis', userId }
  ], { returning: true });
  const [domba, sapi, kambing, , simental] = ternak;

  const pakan = await db.Pakan.bulkCreate([
    { namaPakan: 'Konsentrat Sapi Premium', jenisPakan: 'Konsentrat', stokKg: 250, hargaPerKg: 8500, tanggal: hariLalu(3), userId },
    { namaPakan: 'Rumput Gajah Segar', jenisPakan: 'Hijauan', stokKg: 500, hargaPerKg: 1500, tanggal: hariLalu(1), userId }
  ], { returning: true });
  await pakan[0].setTernak([sapi, simental]);
  await pakan[1].setTernak(ternak);

  await db.Produksi.bulkCreate([
    { jenisProduk: 'Susu Murni', jumlah: 45, satuan: 'Liter', tanggal: hariLalu(0), keterangan: 'Kandang Sapi 1', ternakId: sapi.id, userId },
    { jenisProduk: 'Susu Kambing', jumlah: 12, satuan: 'Liter', tanggal: hariLalu(1), keterangan: 'Kandang Kambing 2', ternakId: kambing.id, userId }
  ]);
  await db.Penjualan.bulkCreate([
    { itemDijual: '2 Ekor Domba Garut', jumlahItem: 2, totalHarga: 7500000, pembeli: 'H. Ismail', tanggal: hariLalu(4), ternakId: domba.id, userId },
    { itemDijual: 'Susu Murni 100 Liter', jumlahItem: 100, totalHarga: 1200000, pembeli: 'Koperasi MilkSehat', tanggal: hariLalu(0), userId }
  ]);
  console.log('Data contoh dibuat.');
}

async function seed() {
  await connectDatabase();
  await buatAkun(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, 'Admin TernakCatat', 'admin');
  await buatAkun(process.env.USER_EMAIL, process.env.USER_PASSWORD, 'Petugas Kandang', 'user');
  await isiDataContoh();
}

if (require.main === module) {
  seed()
    .catch((err) => { console.error('Seed gagal:', err.message); process.exitCode = 1; })
    .finally(() => db.sequelize.close());
}

module.exports = seed;

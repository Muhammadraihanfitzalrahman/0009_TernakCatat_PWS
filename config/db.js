const db = require('../models');

async function connectDatabase() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET belum diisi di environment variable.');
  await db.sequelize.authenticate();
  // Hanya membuat tabel yang belum ada; tabel dan data lama tidak diubah.
  // Di Vercel dilewati agar request pertama cepat: tabel dibuat lebih dulu lewat "npm run seed".
  if (!process.env.VERCEL) await db.sequelize.sync();
}

module.exports = connectDatabase;

const db = require('../models');

// Hanya membuat tabel yang belum ada; tabel dan data lama tidak diubah.
async function connectDatabase() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET belum diisi di environment variable.');
  await db.sequelize.authenticate();
  await db.sequelize.sync();
}

module.exports = connectDatabase;

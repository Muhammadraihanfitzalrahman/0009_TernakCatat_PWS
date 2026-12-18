function tidakDitemukan(req, res) {
  res.status(404).json({ success: false, message: `Endpoint ${req.method} ${req.path} tidak ada.` });
}

// Semua error berakhir di sini agar bentuk response selalu sama.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const kirim = (status, message) => res.status(status).json({ success: false, message });

  if (err.name === 'SequelizeUniqueConstraintError') {
    const kolom = err.errors?.[0]?.path || 'Data';
    return kirim(409, `${kolom} sudah digunakan.`);
  }
  if (err.name === 'SequelizeForeignKeyConstraintError') return kirim(400, 'Data relasi tidak ditemukan.');
  if (err.type === 'entity.parse.failed') return kirim(400, 'Body JSON tidak valid.');
  if (err.type === 'entity.too.large') return kirim(413, 'Body terlalu besar.');
  if (err.constructor.name === 'AppError') return kirim(err.status, err.message);

  // Detail error hanya dicatat di server, tidak dikirim ke client.
  console.error(err);
  return kirim(500, 'Terjadi kesalahan pada server.');
}

module.exports = { tidakDitemukan, errorHandler };

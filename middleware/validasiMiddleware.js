const { validationResult, matchedData } = require('express-validator');
const AppError = require('../utils/AppError');

// Menjalankan aturan validasi. Hanya kolom yang punya aturan yang diteruskan (req.data),
// jadi kolom lain seperti userId atau role tidak bisa disisipkan lewat body.
const validasi = (aturan) => [
  ...aturan,
  (req, res, next) => {
    const hasil = validationResult(req);
    if (!hasil.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validasi gagal.',
        errors: hasil.array({ onlyFirstError: true }).map((e) => ({ field: e.path, message: e.msg }))
      });
    }
    req.data = matchedData(req, { locations: ['body'] });
    req.filter = matchedData(req, { locations: ['query'] });
    next();
  }
];

// Dipasang setelah validasi() pada PUT.
function wajibAdaIsi(req, res, next) {
  if (!Object.keys(req.data).length) throw new AppError(400, 'Kirim minimal satu kolom yang ingin diubah.');
  next();
}

module.exports = { validasi, wajibAdaIsi };

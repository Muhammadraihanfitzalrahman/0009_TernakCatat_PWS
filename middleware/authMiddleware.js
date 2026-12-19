const jwt = require('jsonwebtoken');
const db = require('../models');
const AppError = require('../utils/AppError');

// Memeriksa access token, lalu membaca user dari database supaya role selalu terbaru
// dan akun yang sudah dihapus langsung kehilangan akses.
async function authMiddleware(req, res, next) {
  const [skema, token] = (req.headers.authorization || '').split(' ');
  if (skema !== 'Bearer' || !token) throw new AppError(401, 'Token tidak ditemukan, silakan login.');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Token tidak valid atau sudah kedaluwarsa.');
  }

  const user = await db.User.findByPk(payload.id);
  if (!user) throw new AppError(401, 'Akun tidak ditemukan, silakan login ulang.');
  req.user = user;
  next();
}

module.exports = authMiddleware;

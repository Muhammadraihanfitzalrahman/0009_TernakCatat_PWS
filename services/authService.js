const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const db = require('../models');
const AppError = require('../utils/AppError');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const hashPassword = (password) => bcrypt.hash(password, 10);

// Access token berumur pendek (JWT); refresh token berupa teks acak yang dicatat di database.
async function buatToken(user) {
  const accessToken = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || '15m'
  });
  const refreshToken = crypto.randomBytes(48).toString('hex');
  const hari = Number(process.env.REFRESH_EXPIRES_DAYS) || 7;
  await db.RefreshToken.create({
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + hari * 86400000),
    userId: user.id
  });
  return { accessToken, refreshToken };
}

async function register({ nama, email, password, namaPeternakan }) {
  // Pendaftaran umum selalu ber-role user. Akun admin dibuat lewat seed atau oleh admin lain.
  const user = await db.User.create({
    nama, email, namaPeternakan, password: await hashPassword(password), role: 'user'
  });
  return db.User.findByPk(user.id);
}

async function login({ email, password }) {
  const user = await db.User.scope('denganPassword').findOne({ where: { email } });
  // Pesan disamakan agar orang lain tidak bisa mengecek email mana yang terdaftar.
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AppError(401, 'Email atau password salah.');
  }
  await db.RefreshToken.destroy({ where: { userId: user.id, expiresAt: { [Op.lt]: new Date() } } });
  return { ...(await buatToken(user)), user: await db.User.findByPk(user.id) };
}

// Refresh token hanya berlaku sekali: yang lama dihapus, lalu diganti yang baru.
async function refresh(refreshToken) {
  const catatan = await db.RefreshToken.findOne({ where: { tokenHash: hashToken(refreshToken) } });
  const terhapus = catatan && (await db.RefreshToken.destroy({ where: { id: catatan.id } }));
  if (!terhapus || catatan.expiresAt < new Date()) {
    throw new AppError(401, 'Refresh token tidak valid atau sudah kedaluwarsa.');
  }
  const user = await db.User.findByPk(catatan.userId);
  if (!user) throw new AppError(401, 'Akun tidak ditemukan.');
  return buatToken(user);
}

const logout = (refreshToken) => db.RefreshToken.destroy({ where: { tokenHash: hashToken(refreshToken) } });
const cabutSemuaToken = (userId) => db.RefreshToken.destroy({ where: { userId } });

module.exports = { hashPassword, register, login, refresh, logout, cabutSemuaToken };

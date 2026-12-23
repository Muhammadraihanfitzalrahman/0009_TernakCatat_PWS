const { Op } = require('sequelize');
const db = require('../models');
const AppError = require('../utils/AppError');
const { polaCari } = require('./crudController');
const { hashPassword, cabutSemuaToken } = require('../services/authService');

async function ambil(id) {
  const user = await db.User.findByPk(id);
  if (!user) throw new AppError(404, 'User tidak ditemukan.');
  return user;
}

async function search(req, res) {
  const { search: kata, page = 1, limit = 20 } = req.filter;
  const where = kata
    ? { [Op.or]: ['nama', 'email', 'namaPeternakan'].map((k) => ({ [k]: { [Op.iLike]: polaCari(kata) } })) }
    : {};
  const { rows, count } = await db.User.findAndCountAll({
    where, order: [['id', 'ASC']], limit, offset: (page - 1) * limit
  });
  res.json({
    success: true,
    message: 'Data user berhasil diambil.',
    data: rows,
    pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) }
  });
}

async function detail(req, res) {
  res.json({ success: true, message: 'Data user berhasil diambil.', data: await ambil(req.params.id) });
}

async function create(req, res) {
  const user = await db.User.create({ ...req.data, password: await hashPassword(req.data.password) });
  res.status(201).json({ success: true, message: 'User berhasil ditambahkan.', data: await ambil(user.id) });
}

async function update(req, res) {
  const user = await ambil(req.params.id);
  const data = { ...req.data };
  // Mencegah peternakan kehilangan satu-satunya admin.
  if (user.id === req.user.id && data.role && data.role !== 'admin') {
    throw new AppError(400, 'Anda tidak dapat menurunkan role akun sendiri.');
  }
  if (data.password) {
    data.password = await hashPassword(data.password);
    await cabutSemuaToken(user.id);
  }
  await user.update(data);
  res.json({ success: true, message: 'User berhasil diperbarui.', data: await ambil(user.id) });
}

async function remove(req, res) {
  if (Number(req.params.id) === req.user.id) throw new AppError(400, 'Anda tidak dapat menghapus akun sendiri.');
  const user = await ambil(req.params.id);
  await user.destroy();
  res.json({ success: true, message: 'User berhasil dihapus.' });
}

module.exports = { search, detail, create, update, remove };

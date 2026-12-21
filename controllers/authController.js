const authService = require('../services/authService');

async function register(req, res) {
  const user = await authService.register(req.data);
  res.status(201).json({ success: true, message: 'Registrasi berhasil.', data: user });
}

async function login(req, res) {
  res.json({ success: true, message: 'Login berhasil.', data: await authService.login(req.data) });
}

async function refresh(req, res) {
  const data = await authService.refresh(req.data.refreshToken);
  res.json({ success: true, message: 'Token berhasil diperbarui.', data });
}

async function logout(req, res) {
  await authService.logout(req.data.refreshToken);
  res.json({ success: true, message: 'Logout berhasil.' });
}

function profil(req, res) {
  res.json({ success: true, message: 'Profil berhasil diambil.', data: req.user });
}

async function ubahProfil(req, res) {
  await req.user.update(req.data);
  res.json({ success: true, message: 'Profil berhasil diperbarui.', data: req.user });
}

module.exports = { register, login, refresh, logout, profil, ubahProfil };

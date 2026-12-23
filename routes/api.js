const express = require('express');
const auth = require('../middleware/authMiddleware');
const izinkan = require('../middleware/roleMiddleware');
const { validasi, wajibAdaIsi } = require('../middleware/validasiMiddleware');
const { batasAuth, batasChat } = require('../middleware/rateLimitMiddleware');
const aturan = require('../validations/aturan');

const authController = require('../controllers/authController');
const userController = require('../controllers/userController');
const ternakController = require('../controllers/ternakController');
const pakanController = require('../controllers/pakanController');
const produksiController = require('../controllers/produksiController');
const penjualanController = require('../controllers/penjualanController');
const laporanController = require('../controllers/laporanController');
const chatbotController = require('../controllers/chatbotController');

const router = express.Router();
const semuaRole = [auth, izinkan('admin', 'user')];
const khususAdmin = [auth, izinkan('admin')];

// Autentikasi
router.post('/auth/register', batasAuth, validasi(aturan.register), authController.register);
router.post('/auth/login', batasAuth, validasi(aturan.login), authController.login);
router.post('/auth/refresh', batasAuth, validasi(aturan.refreshToken), authController.refresh);
router.post('/auth/logout', validasi(aturan.refreshToken), authController.logout);
router.get('/auth/me', semuaRole, authController.profil);
router.put('/auth/me', semuaRole, validasi(aturan.profil), wajibAdaIsi, authController.ubahProfil);

// CRUDS: Create, Read, Update, Delete, Search
function cruds(path, controller, aturanData, akses, filterTambahan = []) {
  router.get(path, akses, validasi([...aturan.cari, ...filterTambahan]), controller.search);
  router.get(`${path}/:id`, akses, validasi([aturan.id]), controller.detail);
  router.post(path, akses, validasi(aturanData(true)), controller.create);
  router.put(`${path}/:id`, akses, validasi([aturan.id, ...aturanData(false)]), wajibAdaIsi, controller.update);
  router.delete(`${path}/:id`, akses, validasi([aturan.id]), controller.remove);
}

// Hak akses sama dengan aplikasi TernakCatat: User hanya mengelola ternak dan pakan.
cruds('/ternak', ternakController, aturan.ternak, semuaRole);
cruds('/pakan', pakanController, aturan.pakan, semuaRole, aturan.rentangTanggal);
cruds('/produksi', produksiController, aturan.produksi, khususAdmin, aturan.rentangTanggal);
cruds('/penjualan', penjualanController, aturan.penjualan, khususAdmin, aturan.rentangTanggal);
cruds('/users', userController, aturan.user, khususAdmin);

// Laporan dan pengelolaan data
router.get('/ringkasan', semuaRole, laporanController.ringkasan);
router.get('/laporan', khususAdmin, validasi([aturan.bulan]), laporanController.keuangan);
router.delete('/data', khususAdmin, validasi(aturan.hapusSemua), laporanController.hapusSemuaData);

// Chatbot
router.post('/chatbot', semuaRole, batasChat, validasi(aturan.pesanChat), chatbotController.kirim);
router.get('/chatbot/riwayat', semuaRole, chatbotController.riwayat);
router.delete('/chatbot/riwayat', semuaRole, chatbotController.hapusRiwayat);

module.exports = router;

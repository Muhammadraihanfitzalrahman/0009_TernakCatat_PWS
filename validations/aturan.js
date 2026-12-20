const { body, param, query } = require('express-validator');
const db = require('../models');

const MAKS_INT = 2147483647;

// ---- Pembuat aturan ----
// wajib = true untuk POST; pada PUT kolom boleh tidak dikirim (hanya kolom yang dikirim yang diubah).
const mulai = (kolom, wajib) => (wajib
  ? body(kolom).exists({ values: 'null' }).withMessage(`${kolom} wajib diisi.`).bail()
  : body(kolom).optional());

const teks = (kolom, wajib, maks = 150) => mulai(kolom, wajib)
  .isString().withMessage(`${kolom} harus berupa teks.`).bail()
  .trim().isLength({ min: 1, max: maks }).withMessage(`${kolom} harus 1-${maks} karakter.`);

const angka = (kolom, wajib, { lebihDariNol = false } = {}) => mulai(kolom, wajib)
  .custom((v) => ['number', 'string'].includes(typeof v)).withMessage(`${kolom} harus berupa angka.`).bail()
  .isFloat({ min: 0, max: 1e12 }).withMessage(`${kolom} harus berupa angka minimal 0.`).bail()
  .toFloat()
  .custom((v) => !lebihDariNol || v > 0).withMessage(`${kolom} harus lebih dari 0.`);

const bulat = (kolom, wajib) => mulai(kolom, wajib)
  .custom((v) => ['number', 'string'].includes(typeof v)).withMessage(`${kolom} harus berupa angka bulat.`).bail()
  .isInt({ min: 0, max: 1000 }).withMessage(`${kolom} harus angka bulat 0-1000.`).toInt();

const tanggal = (kolom, wajib) => mulai(kolom, wajib)
  .isString().bail()
  .isDate({ format: 'YYYY-MM-DD', strictMode: true, delimiters: ['-'] })
  .withMessage(`${kolom} harus tanggal valid dengan format YYYY-MM-DD.`);

const idRelasi = (kolom) => body(kolom).optional()
  .custom((v) => v === null || (Number.isInteger(v) && v > 0 && v <= MAKS_INT))
  .withMessage(`${kolom} harus berupa ID atau null.`);

// ---- Aturan umum ----
const id = param('id').isInt({ min: 1, max: MAKS_INT }).withMessage('ID tidak valid.').toInt();

const cari = [
  query('search').optional().isString().trim().isLength({ max: 100 }).withMessage('search maksimal 100 karakter.'),
  query('page').optional().isInt({ min: 1, max: 100000 }).withMessage('page minimal 1.').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit harus 1-100.').toInt()
];

const rentangTanggal = ['dari', 'sampai'].map((q) => query(q).optional()
  .isDate({ format: 'YYYY-MM-DD', strictMode: true, delimiters: ['-'] }).withMessage(`${q} harus YYYY-MM-DD.`));

const bulan = query('bulan').optional().matches(/^[12]\d{3}-(0[1-9]|1[0-2])$/)
  .withMessage('bulan harus berformat YYYY-MM.');

// ---- Aturan per fitur ----
const ternak = (wajib) => [
  teks('kode', wajib, 30),
  teks('jenis', wajib),
  bulat('umurBulan', wajib),
  angka('beratKg', wajib, { lebihDariNol: true }),
  teks('statusKesehatan', false, 50)
];

const pakan = (wajib) => [
  teks('namaPakan', wajib),
  teks('jenisPakan', wajib),
  angka('stokKg', wajib),
  angka('hargaPerKg', wajib),
  tanggal('tanggal', wajib),
  body('ternakIds').optional()
    .custom((v) => Array.isArray(v) && v.length <= 500 && v.every((n) => Number.isInteger(n) && n > 0 && n <= MAKS_INT))
    .withMessage('ternakIds harus berupa array ID ternak.')
];

const produksi = (wajib) => [
  teks('jenisProduk', wajib),
  angka('jumlah', wajib),
  teks('satuan', wajib, 30),
  tanggal('tanggal', wajib),
  body('keterangan').optional().isString().trim().isLength({ max: 255 }).withMessage('keterangan maksimal 255 karakter.'),
  idRelasi('ternakId')
];

const penjualan = (wajib) => [
  teks('itemDijual', wajib),
  angka('jumlahItem', wajib),
  angka('totalHarga', wajib),
  teks('pembeli', wajib),
  tanggal('tanggal', wajib),
  idRelasi('ternakId')
];

const email = (wajib) => mulai('email', wajib)
  .isString().bail().trim().toLowerCase().isEmail().withMessage('Format email salah.')
  .isLength({ max: 150 }).withMessage('email maksimal 150 karakter.');

// bcrypt hanya membaca 72 byte pertama, jadi password yang lebih panjang ditolak.
const password = (wajib) => mulai('password', wajib)
  .isString().bail().isLength({ min: 6 }).withMessage('password minimal 6 karakter.')
  .custom((v) => Buffer.byteLength(v) <= 72).withMessage('password terlalu panjang.');

const register = [teks('nama', true, 100), email(true), password(true), teks('namaPeternakan', false, 100)];
const login = [
  body('email').isString().trim().toLowerCase().notEmpty().withMessage('email wajib diisi.'),
  body('password').isString().notEmpty().withMessage('password wajib diisi.')
];
const refreshToken = [body('refreshToken').isString().isLength({ min: 1, max: 200 }).withMessage('refreshToken wajib diisi.')];
const profil = [teks('nama', false, 100), teks('namaPeternakan', false, 100)];

const user = (wajib) => [
  teks('nama', wajib, 100), email(wajib), password(wajib), teks('namaPeternakan', false, 100),
  body('role').optional().isIn(db.User.getAttributes().role.values).withMessage('role harus admin atau user.')
];

const pesanChat = [
  body('message').isString().withMessage('message harus berupa teks.').bail()
    .trim().isLength({ min: 1, max: 500 }).withMessage('message harus 1-500 karakter.')
];

const hapusSemua = [
  body('konfirmasi').equals('HAPUS SEMUA').withMessage('Isi konfirmasi dengan teks: HAPUS SEMUA')
];

module.exports = {
  id, cari, rentangTanggal, bulan, hapusSemua,
  ternak, pakan, produksi, penjualan, user,
  register, login, refreshToken, profil, pesanChat
};

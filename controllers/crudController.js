const { Op } = require('sequelize');
const db = require('../models');
const AppError = require('../utils/AppError');

// Karakter % dan _ punya arti khusus di ILIKE, jadi harus di-escape.
const polaCari = (teks) => `%${teks.replace(/[\\%_]/g, '\\$&')}%`;

/**
 * Membuat 5 fungsi CRUDS (search, detail, create, update, remove) untuk satu model.
 * Ternak, Pakan, Produksi, dan Penjualan alurnya sama, jadi cukup ditulis satu kali.
 *
 * @param {object} opsi
 * @param {string}   opsi.model      nama model Sequelize
 * @param {string}   opsi.label      nama data untuk pesan response
 * @param {string[]} opsi.kolomCari  kolom yang dicocokkan dengan ?search=
 * @param {Array}    opsi.urutan     urutan data
 * @param {Function} opsi.relasi     (req) => include Sequelize
 * @param {boolean}  opsi.adaTanggal mengaktifkan filter ?dari= dan ?sampai=
 * @param {Function} opsi.simpanRelasi (data, body, transaction) => menyimpan relasi many-to-many
 */
function buatCrudController({ model, label, kolomCari, urutan, relasi, adaTanggal = false, simpanRelasi }) {
  const Model = db[model];

  async function ambil(req, id = req.params.id) {
    const data = await Model.findByPk(id, { include: relasi(req) });
    if (!data) throw new AppError(404, `${label} tidak ditemukan.`);
    return data;
  }

  async function search(req, res) {
    const { search: kata, page = 1, limit = 20, dari, sampai } = req.filter;
    const where = {};
    if (kata) where[Op.or] = kolomCari.map((kolom) => ({ [kolom]: { [Op.iLike]: polaCari(kata) } }));
    if (adaTanggal && (dari || sampai)) {
      where.tanggal = { ...(dari && { [Op.gte]: dari }), ...(sampai && { [Op.lte]: sampai }) };
    }

    const { rows, count } = await Model.findAndCountAll({
      where, include: relasi(req), order: urutan, limit, offset: (page - 1) * limit, distinct: true
    });
    res.json({
      success: true,
      message: `${label} berhasil diambil.`,
      data: rows,
      pagination: { page, limit, total: count, totalPages: Math.ceil(count / limit) }
    });
  }

  async function detail(req, res) {
    res.json({ success: true, message: `${label} berhasil diambil.`, data: await ambil(req) });
  }

  async function create(req, res) {
    const baru = await db.sequelize.transaction(async (transaction) => {
      const data = await Model.create({ ...req.data, userId: req.user.id }, { transaction });
      if (simpanRelasi) await simpanRelasi(data, req.data, transaction);
      return data;
    });
    res.status(201).json({ success: true, message: `${label} berhasil ditambahkan.`, data: await ambil(req, baru.id) });
  }

  async function update(req, res) {
    const data = await ambil(req);
    await db.sequelize.transaction(async (transaction) => {
      await data.update(req.data, { transaction });
      if (simpanRelasi) await simpanRelasi(data, req.data, transaction);
    });
    res.json({ success: true, message: `${label} berhasil diperbarui.`, data: await ambil(req) });
  }

  async function remove(req, res) {
    const jumlah = await Model.destroy({ where: { id: req.params.id } });
    if (!jumlah) throw new AppError(404, `${label} tidak ditemukan.`);
    res.json({ success: true, message: `${label} berhasil dihapus.` });
  }

  return { search, detail, create, update, remove };
}

module.exports = { buatCrudController, polaCari };

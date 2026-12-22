const db = require('../models');
const AppError = require('../utils/AppError');
const { buatCrudController } = require('./crudController');

// ternakIds: ternak mana saja yang memakan pakan ini (relasi many-to-many).
async function simpanRelasi(pakan, { ternakIds }, transaction) {
  if (!ternakIds) return;
  const ids = [...new Set(ternakIds)];
  const jumlah = await db.Ternak.count({ where: { id: ids }, transaction });
  if (jumlah !== ids.length) throw new AppError(400, 'Ada ternakIds yang tidak ditemukan.');
  await pakan.setTernak(ids, { transaction });
}

module.exports = buatCrudController({
  model: 'Pakan',
  label: 'Data pakan',
  kolomCari: ['namaPakan', 'jenisPakan'],
  urutan: [['id', 'DESC']],
  adaTanggal: true,
  simpanRelasi,
  relasi: () => [
    { association: 'pencatat', attributes: ['id', 'nama'] },
    { association: 'ternak', attributes: ['id', 'kode', 'jenis'], through: { attributes: [] } }
  ]
});

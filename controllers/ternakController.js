const { buatCrudController } = require('./crudController');

module.exports = buatCrudController({
  model: 'Ternak',
  label: 'Data ternak',
  kolomCari: ['kode', 'jenis', 'statusKesehatan'],
  urutan: [['kode', 'ASC']],
  relasi: () => [
    { association: 'pencatat', attributes: ['id', 'nama'] },
    { association: 'pakan', attributes: ['id', 'namaPakan', 'jenisPakan'], through: { attributes: [] } }
  ]
});

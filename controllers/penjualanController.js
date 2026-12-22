const { buatCrudController } = require('./crudController');

module.exports = buatCrudController({
  model: 'Penjualan',
  label: 'Data penjualan',
  kolomCari: ['itemDijual', 'pembeli'],
  urutan: [['id', 'DESC']],
  adaTanggal: true,
  relasi: () => [
    { association: 'pencatat', attributes: ['id', 'nama'] },
    { association: 'ternak', attributes: ['id', 'kode', 'jenis'] }
  ]
});

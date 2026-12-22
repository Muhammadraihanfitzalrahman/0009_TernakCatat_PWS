const { buatCrudController } = require('./crudController');

module.exports = buatCrudController({
  model: 'Produksi',
  label: 'Data produksi',
  kolomCari: ['jenisProduk', 'satuan', 'keterangan'],
  urutan: [['id', 'DESC']],
  adaTanggal: true,
  relasi: () => [
    { association: 'pencatat', attributes: ['id', 'nama'] },
    { association: 'ternak', attributes: ['id', 'kode', 'jenis'] }
  ]
});

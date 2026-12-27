// Tidak membutuhkan database.
const test = require('node:test');
const assert = require('node:assert/strict');
const { hitungLaporan } = require('../services/laporanService');
const { geserBulan, tampilBulan } = require('../utils/tanggal');
const kategoriStatus = require('../utils/statusKesehatan');

test('geserBulan melewati pergantian tahun', () => {
  assert.equal(geserBulan('2026-01', -1), '2025-12');
  assert.equal(geserBulan('2026-12', 1), '2027-01');
  assert.equal(tampilBulan('2026-12'), 'Desember 2026');
});

test('kategoriStatus sama dengan aplikasi TernakCatat', () => {
  assert.equal(kategoriStatus('Sehat'), 'Sehat');
  assert.equal(kategoriStatus('Perlu Perhatian'), 'Perhatian');
  assert.equal(kategoriStatus('Tidak Sehat'), 'Kritis');
});

test('Laporan menghitung laba, rincian, dan tren 6 bulan', () => {
  const l = hitungLaporan('2026-12', {
    penjualan: [
      { itemDijual: 'Susu', totalHarga: 100, tanggal: '2026-12-01' },
      { itemDijual: 'Susu ', totalHarga: 50, tanggal: '2026-12-31' },
      { itemDijual: 'Domba', totalHarga: 999, tanggal: '2026-11-30' }
    ],
    pakan: [{ namaPakan: 'Rumput', stokKg: 10, hargaPerKg: 20, tanggal: '2026-12-05' }],
    produksi: [
      { jenisProduk: 'Susu', jumlah: 5, satuan: 'Liter', tanggal: '2026-12-05' },
      { jenisProduk: 'Susu', jumlah: 2, satuan: 'Kg', tanggal: '2026-12-05' }
    ]
  });
  assert.equal(l.labaRugi, -50);
  assert.deepEqual(l.rincianPenjualan, [{ nama: 'Susu', nilai: 150, jumlahCatatan: 2 }]);
  assert.equal(l.rincianProduksi.length, 2);
  assert.equal(l.tren.length, 6);
  assert.equal(l.tren[0].bulan, '2026-07');
  assert.equal(l.tren[4].laba, 999);
});

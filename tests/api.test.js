// Tes alur lengkap memakai PostgreSQL sungguhan. SEMUA TABEL DI DATABASE TES AKAN DIHAPUS.
// Jalankan dengan TEST_POSTGRES_URL yang mengarah ke database khusus tes; tanpa itu tes ini dilewati.
const test = require('node:test');
const assert = require('node:assert/strict');

const url = process.env.TEST_POSTGRES_URL;
const lewati = url ? false : 'TEST_POSTGRES_URL belum diisi';

if (url) {
  const u = new URL(url);
  if (!u.pathname.includes('test')) throw new Error('Nama database tes harus mengandung kata "test".');
  Object.assign(process.env, {
    POSTGRES_URL: '', DB_HOST: u.hostname, DB_PORT: u.port || '5432', DB_USER: decodeURIComponent(u.username),
    DB_PASS: decodeURIComponent(u.password), DB_DATABASE: u.pathname.slice(1), JWT_SECRET: 'rahasia-tes', JWT_EXPIRES: '15m',
    ADMIN_EMAIL: 'admin@tes.id', ADMIN_PASSWORD: 'admin-tes', USER_EMAIL: '', USER_PASSWORD: '', GEMINI_API_KEY: ''
  });
}

test('Alur API', { skip: lewati }, async (t) => {
  const db = require('../models');
  await db.sequelize.drop({ cascade: true });
  await require('../config/seed')();
  const server = require('../index').listen(0);
  const dasar = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { server.close(); await db.sequelize.close(); });

  const api = async (method, path, { token, body, mentah } = {}) => {
    const r = await fetch(`${dasar}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: mentah ?? (body && JSON.stringify(body))
    });
    return { status: r.status, ...(await r.json()) };
  };

  let admin;
  let user;

  await t.test('register, login, refresh, dan logout', async () => {
    const akun = { nama: 'Arif', email: 'Arif@Tes.id', password: 'rahasia1' };
    const daftar = await api('POST', '/auth/register', { body: { ...akun, role: 'admin' } });
    assert.equal(daftar.status, 201);
    assert.equal(daftar.data.role, 'user', 'role admin tidak boleh disisipkan saat register');
    assert.equal(daftar.data.password, undefined);
    assert.equal((await api('POST', '/auth/register', { body: akun })).status, 409);
    assert.equal((await api('POST', '/auth/login', { body: { email: akun.email, password: 'salah' } })).status, 401);
    assert.equal((await api('POST', '/auth/login', { body: { email: { a: 1 }, password: ['x'] } })).status, 400);

    const masuk = await api('POST', '/auth/login', { body: akun });
    assert.equal(masuk.data.user.password, undefined);
    const baru = await api('POST', '/auth/refresh', { body: { refreshToken: masuk.data.refreshToken } });
    assert.equal(baru.status, 200);
    assert.equal((await api('POST', '/auth/refresh', { body: { refreshToken: masuk.data.refreshToken } })).status, 401, 'token lama hangus');
    await api('POST', '/auth/logout', { body: { refreshToken: baru.data.refreshToken } });
    assert.equal((await api('POST', '/auth/refresh', { body: { refreshToken: baru.data.refreshToken } })).status, 401);
    user = baru.data.accessToken;
    admin = (await api('POST', '/auth/login', { body: { email: 'admin@tes.id', password: 'admin-tes' } })).data.accessToken;
  });

  await t.test('token dan role diperiksa', async () => {
    assert.equal((await api('GET', '/ternak')).status, 401);
    assert.equal((await api('GET', '/ternak', { token: 'palsu' })).status, 401);
    for (const p of ['/produksi', '/penjualan', '/users', '/laporan']) {
      assert.equal((await api('GET', p, { token: user })).status, 403, p);
    }
    assert.equal((await api('DELETE', '/data', { token: user, body: { konfirmasi: 'HAPUS SEMUA' } })).status, 403);
  });

  const contoh = {
    '/ternak': [{ kode: 'TES-100', jenis: 'Domba Tes', umurBulan: 3, beratKg: 20.5 }, { beratKg: 22 }, 'domba tes'],
    '/pakan': [{ namaPakan: 'Dedak Tes', jenisPakan: 'Konsentrat', stokKg: 40, hargaPerKg: 3000, tanggal: '2026-12-01', ternakIds: [1, 2, 2] }, { ternakIds: [3] }, 'dedak'],
    '/produksi': [{ jenisProduk: 'Telur Tes', jumlah: 30, satuan: 'Butir', tanggal: '2026-12-01', ternakId: 1 }, { ternakId: null }, 'telur'],
    '/penjualan': [{ itemDijual: 'Telur Tes', jumlahItem: 30, totalHarga: 60000, pembeli: 'Bu Tes', tanggal: '2026-12-01' }, { totalHarga: 65000 }, 'bu tes'],
    '/users': [{ nama: 'Budi Tes', email: 'budi@tes.id', password: 'rahasia1', role: 'user' }, { nama: 'Budi Baru' }, 'budi@']
  };
  for (const [path, [isi, ubah, kata]] of Object.entries(contoh)) {
    await t.test(`CRUDS ${path}`, async () => {
      const token = admin;
      const buat = await api('POST', path, { token, body: { ...isi, id: 999, userId: 999 } });
      assert.equal(buat.status, 201, JSON.stringify(buat));
      assert.notEqual(buat.data.id, 999);
      assert.equal(buat.data.password, undefined);
      const satu = `${path}/${buat.data.id}`;
      assert.equal((await api('GET', satu, { token })).status, 200);

      const cari = await api('GET', `${path}?search=${encodeURIComponent(kata)}`, { token });
      assert.deepEqual([cari.data.length, cari.pagination.total], [1, 1]);
      assert.equal((await api('GET', `${path}?search=%25`, { token })).data.length, 0, '% bukan wildcard');

      const edit = await api('PUT', satu, { token, body: ubah });
      assert.equal(edit.status, 200, JSON.stringify(edit));
      if (ubah.ternakIds) assert.deepEqual(edit.data.ternak.map((x) => x.id), ubah.ternakIds);
      else for (const [k, v] of Object.entries(ubah)) assert.equal(edit.data[k], v);

      assert.equal((await api('PUT', satu, { token, body: {} })).status, 400);
      assert.equal((await api('PUT', satu, { token, body: { kolomLiar: 1 } })).status, 400);
      assert.equal((await api('POST', path, { token, body: {} })).status, 400);
      assert.equal((await api('GET', `${path}/abc`, { token })).status, 400);
      assert.equal((await api('DELETE', satu, { token })).status, 200);
      assert.equal((await api('GET', satu, { token })).status, 404);
      assert.equal((await api('DELETE', satu, { token })).status, 404);
    });
  }

  await t.test('data tidak valid ditolak', async () => {
    const dasarTernak = contoh['/ternak'][0];
    for (const salah of [{ beratKg: 0 }, { beratKg: [5] }, { umurBulan: 1.5 }, { umurBulan: 'abc' }, { kode: '  ' }, { jenis: null }]) {
      assert.equal((await api('POST', '/ternak', { token: user, body: { ...dasarTernak, ...salah } })).status, 400, JSON.stringify(salah));
    }
    assert.equal((await api('POST', '/ternak', { token: user, body: { ...dasarTernak, kode: 'DOM-001' } })).status, 409);
    const p = contoh['/pakan'][0];
    assert.equal((await api('POST', '/pakan', { token: user, body: { ...p, tanggal: '2026-02-30' } })).status, 400);
    assert.equal((await api('POST', '/pakan', { token: user, body: { ...p, ternakIds: [9999] } })).status, 400);
    assert.equal((await api('GET', '/pakan?search=dedak', { token: user })).data.length, 0, 'transaksi dibatalkan');
    assert.equal((await api('POST', '/produksi', { token: admin, body: { ...contoh['/produksi'][0], ternakId: 9999 } })).status, 400);
    assert.equal((await api('POST', '/ternak', { token: user, mentah: '{rusak' })).status, 400);
    assert.equal((await api('GET', '/ternak?limit=1000', { token: user })).status, 400);
  });

  await t.test('halaman dan filter tanggal', async () => {
    const h = await api('GET', '/ternak?page=2&limit=2', { token: user });
    assert.deepEqual([h.data.length, h.pagination.totalPages, h.data[0].kode], [2, 3, 'KMB-003']);
    assert.equal((await api('GET', '/pakan?dari=2000-01-01&sampai=2000-12-31', { token: user })).data.length, 0);
  });

  await t.test('laporan dan ringkasan', async () => {
    const r = await api('GET', '/ringkasan', { token: user });
    assert.deepEqual(r.data.status, { Sehat: 3, Perhatian: 1, Kritis: 1 });
    const l = await api('GET', '/laporan', { token: admin });
    assert.equal(l.data.tren.length, 6);
    assert.equal(l.data.labaRugi, l.data.totalPemasukan - l.data.totalPengeluaranPakan);
    assert.equal((await api('GET', '/laporan?bulan=2026-13', { token: admin })).status, 400);
  });

  await t.test('chatbot menjawab dari database sesuai role', async () => {
    const tanya = async (message, token = admin) => (await api('POST', '/chatbot', { token, body: { message } })).data.reply;
    assert.match(await tanya('Berapa jumlah ternak saya?'), /5 ekor ternak/);
    assert.match(await tanya('ada berapa sapi?'), /2 ekor sapi/);
    assert.match(await tanya('Ternak mana yang sakit?'), /KMB-003[\s\S]*SPI-005/);
    assert.match(await tanya('cek dom-001'), /Domba Garut[\s\S]*Rumput Gajah/);
    assert.match(await tanya('cek ABC-999'), /tidak ditemukan/);
    assert.match(await tanya('ternak paling berat'), /SPI-005/);
    assert.match(await tanya('stok pakan'), /750 kg/);
    assert.match(await tanya('berapa laba bulan ini'), /Laba|Rugi/);
    assert.match(await tanya('penjualan januari 2020'), /Belum ada penjualan pada Januari 2020/);
    assert.match(await tanya('siapa presiden?'), /belum paham/);
    for (const q of ['berapa laba bulan ini', 'siapa pembeli terakhir', 'hasil susu']) {
      assert.match(await tanya(q, user), /hanya bisa dilihat oleh Admin/, q);
    }
    assert.equal((await api('POST', '/chatbot', { token: user, body: { message: '  ' } })).status, 400);
    assert.equal((await api('GET', '/chatbot/riwayat', { token: user })).data.length, 6, 'riwayat terpisah per akun');
    await api('DELETE', '/chatbot/riwayat', { token: user });
    assert.equal((await api('GET', '/chatbot/riwayat', { token: user })).data.length, 0);
  });

  await t.test('pengamanan akun admin', async () => {
    const saya = (await api('GET', '/auth/me', { token: admin })).data.id;
    assert.equal((await api('DELETE', `/users/${saya}`, { token: admin })).status, 400);
    assert.equal((await api('PUT', `/users/${saya}`, { token: admin, body: { role: 'user' } })).status, 400);
    const arif = (await api('GET', '/users?search=arif', { token: admin })).data[0].id;
    await api('DELETE', `/users/${arif}`, { token: admin });
    assert.equal((await api('GET', '/ternak', { token: user })).status, 401, 'akun terhapus langsung kehilangan akses');
  });

  await t.test('hapus semua data membutuhkan konfirmasi', async () => {
    assert.equal((await api('DELETE', '/data', { token: admin, body: {} })).status, 400);
    assert.equal((await api('DELETE', '/data', { token: admin, body: { konfirmasi: 'HAPUS SEMUA' } })).status, 200);
    assert.equal((await api('GET', '/ternak', { token: admin })).pagination.total, 0);
  });

  await t.test('halaman chatbot, Swagger, dan 404', async () => {
    for (const p of ['/', '/api-docs', '/openapi.json']) assert.equal((await fetch(dasar + p)).status, 200, p);
    assert.equal((await api('GET', '/tidak-ada')).status, 404);
  });
});

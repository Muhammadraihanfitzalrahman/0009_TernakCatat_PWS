// Dokumen OpenAPI 3.0.3. tests/openapi.test.js memastikan isinya cocok dengan routes/api.js.
const ref = (nama) => ({ $ref: `#/components/schemas/${nama}` });
const json = (schema) => ({ 'application/json': { schema } });
const int = (example) => ({ type: 'integer', example });
const num = (example) => ({ type: 'number', example });
const str = (example, lain = {}) => ({ type: 'string', example, ...lain });
const tgl = str('2026-12-27', { format: 'date' });
const objek = (properties, required) => ({ type: 'object', properties, ...(required && { required }) });
const daftar = (items) => ({ type: 'array', items });

const sukses = (data, lain = {}) => objek({
  success: { type: 'boolean', example: true }, message: str('Berhasil.'), ...(data && { data }), ...lain
});

const DESKRIPSI = {
  400: 'Validasi gagal atau permintaan tidak valid', 401: 'Belum login atau token tidak valid',
  403: 'Role tidak memiliki akses', 404: 'Data tidak ditemukan', 409: 'Data sudah digunakan',
  429: 'Terlalu banyak permintaan', 500: 'Kesalahan server', 503: 'Database tidak dapat dihubungi'
};
const respons = (kode, schema, gagal) => {
  const hasil = { [kode]: { description: kode === 201 ? 'Berhasil dibuat' : 'Berhasil', content: json(schema) } };
  [...gagal, 500, 503].forEach((k) => {
    hasil[k] = { description: DESKRIPSI[k], content: json(ref(k === 400 ? 'ValidasiGagal' : 'Gagal')) };
  });
  return hasil;
};

function operasi(tag, summary, { body, kode = 200, data, lain, gagal = [], params, publik = false, description }) {
  return {
    tags: [tag],
    summary,
    ...(description && { description }),
    security: publik ? [] : [{ bearerAuth: [] }],
    ...(params && { parameters: params }),
    ...(body && { requestBody: { required: true, content: json(body) } }),
    responses: respons(kode, sukses(data, lain), publik ? gagal : [401, ...gagal])
  };
}

const paramId = { name: 'id', in: 'path', required: true, schema: int(1) };
const query = (name, schema, description) => ({ name, in: 'query', required: false, schema, description });
const queryCari = (kolom) => [
  query('search', { type: 'string' }, `Kata kunci, dicocokkan dengan ${kolom}`),
  query('page', { type: 'integer', minimum: 1, default: 1 }, 'Nomor halaman'),
  query('limit', { type: 'integer', minimum: 1, maximum: 100, default: 20 }, 'Jumlah data per halaman')
];
const queryTanggal = [
  query('dari', { type: 'string', format: 'date' }, 'Tanggal awal (YYYY-MM-DD)'),
  query('sampai', { type: 'string', format: 'date' }, 'Tanggal akhir (YYYY-MM-DD)')
];

function cruds(path, { tag, schema, kolom, admin, tanggal, gagalSimpan = [] }) {
  const tolak = admin ? [403] : [];
  const akses = admin ? 'Akses: admin.' : 'Akses: admin dan user.';
  return {
    [path]: {
      get: operasi(tag, `Daftar dan pencarian ${tag.toLowerCase()}`, {
        description: akses, params: [...queryCari(kolom), ...(tanggal ? queryTanggal : [])],
        data: daftar(ref(schema)), lain: { pagination: ref('Pagination') }, gagal: [400, ...tolak]
      }),
      post: operasi(tag, `Tambah ${tag.toLowerCase()}`, {
        description: akses, kode: 201, body: ref(`${schema}Input`), data: ref(schema), gagal: [400, ...tolak, ...gagalSimpan]
      })
    },
    [`${path}/{id}`]: {
      get: operasi(tag, `Detail ${tag.toLowerCase()}`, {
        description: akses, params: [paramId], data: ref(schema), gagal: [400, ...tolak, 404]
      }),
      put: operasi(tag, `Ubah ${tag.toLowerCase()}`, {
        description: `${akses} Cukup kirim kolom yang ingin diubah.`, params: [paramId],
        body: ref(`${schema}Ubah`), data: ref(schema), gagal: [400, ...tolak, 404, ...gagalSimpan]
      }),
      delete: operasi(tag, `Hapus ${tag.toLowerCase()}`, {
        description: akses, params: [paramId], gagal: [400, ...tolak, 404]
      })
    }
  };
}

// ---- Kolom input ----
const input = {
  Ternak: [{
    kode: str('DOM-006'), jenis: str('Domba Garut'), umurBulan: int(8), beratKg: num(45),
    statusKesehatan: str('Sehat', { description: 'Contoh: Sehat, Perlu Perhatian, Kritis' })
  }, ['kode', 'jenis', 'umurBulan', 'beratKg']],
  Pakan: [{
    namaPakan: str('Rumput Gajah Segar'), jenisPakan: str('Hijauan'), stokKg: num(500), hargaPerKg: num(1500),
    tanggal: tgl, ternakIds: { ...daftar({ type: 'integer' }), example: [1, 2], description: 'ID ternak yang memakan pakan ini' }
  }, ['namaPakan', 'jenisPakan', 'stokKg', 'hargaPerKg', 'tanggal']],
  Produksi: [{
    jenisProduk: str('Susu Murni'), jumlah: num(45), satuan: str('Liter'), tanggal: tgl,
    keterangan: str('Kandang Sapi 1'), ternakId: { ...int(2), nullable: true }
  }, ['jenisProduk', 'jumlah', 'satuan', 'tanggal']],
  Penjualan: [{
    itemDijual: str('Susu Murni 100 Liter'), jumlahItem: num(100), totalHarga: num(1200000),
    pembeli: str('Koperasi MilkSehat'), tanggal: tgl, ternakId: { ...int(2), nullable: true }
  }, ['itemDijual', 'jumlahItem', 'totalHarga', 'pembeli', 'tanggal']],
  User: [{
    nama: str('Arif Hidayat'), email: str('arif@example.com', { format: 'email' }),
    password: str('rahasia123', { format: 'password', minLength: 6 }), namaPeternakan: str('AgroFarm Nusantara'),
    role: str('user', { enum: ['admin', 'user'] })
  }, ['nama', 'email', 'password']]
};

const waktu = str('2026-12-27T05:00:00.000Z', { format: 'date-time' });
const pencatat = { ...objek({ id: int(1), nama: str('Admin TernakCatat') }), nullable: true };
const ringkasTernak = objek({ id: int(1), kode: str('DOM-001'), jenis: str('Domba Garut') });
const catatan = (kolom, relasi) => objek({
  id: int(1), ...kolom, userId: { ...int(1), nullable: true }, createdAt: waktu, updatedAt: waktu, pencatat, ...relasi
});
// ternakIds dan password hanya untuk input, tidak ada di response.
const { ternakIds, ...kolomPakan } = input.Pakan[0];
const { password, ...kolomUser } = input.User[0];

const schemas = {
  Gagal: objek({ success: { type: 'boolean', example: false }, message: str('Pesan kesalahan.') }),
  ValidasiGagal: objek({
    success: { type: 'boolean', example: false }, message: str('Validasi gagal.'),
    errors: daftar(objek({ field: str('kode'), message: str('kode wajib diisi.') }))
  }),
  Pagination: objek({ page: int(1), limit: int(20), total: int(5), totalPages: int(1) }),
  Token: objek({ accessToken: str('eyJhbGciOi...'), refreshToken: str('9f2c...') }),
  RegisterInput: objek({ nama: kolomUser.nama, email: kolomUser.email, password, namaPeternakan: kolomUser.namaPeternakan }, ['nama', 'email', 'password']),
  LoginInput: objek({ email: kolomUser.email, password }, ['email', 'password']),
  RefreshInput: objek({ refreshToken: str('9f2c...') }, ['refreshToken']),
  ProfilInput: objek({ nama: kolomUser.nama, namaPeternakan: kolomUser.namaPeternakan }),
  User: objek({ id: int(1), ...kolomUser, createdAt: waktu, updatedAt: waktu }),
  Ternak: catatan(input.Ternak[0], {
    pakan: daftar(objek({ id: int(1), namaPakan: str('Rumput Gajah Segar'), jenisPakan: str('Hijauan') }))
  }),
  Pakan: catatan(kolomPakan, { ternak: daftar(ringkasTernak) }),
  Produksi: catatan(input.Produksi[0], { ternak: { ...ringkasTernak, nullable: true } }),
  Penjualan: catatan(input.Penjualan[0], { ternak: { ...ringkasTernak, nullable: true } }),
  Rincian: objek({ nama: str('Susu Murni'), nilai: num(1200000), jumlahCatatan: int(1), keterangan: str('Liter') }),
  Laporan: objek({
    bulan: str('2026-12'), namaBulan: str('Desember 2026'), totalPemasukan: num(8700000), jumlahTransaksi: int(2),
    totalPengeluaranPakan: num(2875000), jumlahPembelianPakan: int(2), labaRugi: num(5825000),
    rincianPenjualan: daftar(ref('Rincian')), rincianPakan: daftar(ref('Rincian')), rincianProduksi: daftar(ref('Rincian')),
    tren: daftar(objek({ bulan: str('2026-12'), pemasukan: num(8700000), pengeluaran: num(2875000), laba: num(5825000) }))
  }),
  Ringkasan: objek({
    jumlahTernak: int(5), status: objek({ Sehat: int(3), Perhatian: int(1), Kritis: int(1) }),
    jumlahPakan: int(2), totalStokPakanKg: num(750)
  }),
  Chat: objek({ id: int(1), pengirim: str('user', { enum: ['user', 'bot'] }), pesan: str('Berapa jumlah ternak saya?'), createdAt: waktu })
};
Object.entries(input).forEach(([nama, [properties, required]]) => {
  schemas[`${nama}Input`] = objek(properties, required);
  schemas[`${nama}Ubah`] = objek(properties);
});

const AUTH = 'Autentikasi';
const CHAT = 'Chatbot';

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'TernakCatat API',
    version: '1.0.0',
    description: 'REST API pencatatan peternakan. Cara mencoba: jalankan POST /auth/login, salin accessToken, '
      + 'klik Authorize, lalu tempel token tanpa kata Bearer.'
  },
  servers: [{ url: '/api', description: 'Server yang sedang dibuka (lokal atau Vercel)' }],
  tags: [
    { name: AUTH, description: 'Register, login, access token, dan refresh token' },
    { name: 'Ternak', description: 'CRUDS ternak (admin dan user)' },
    { name: 'Pakan', description: 'CRUDS pakan (admin dan user)' },
    { name: 'Produksi', description: 'CRUDS hasil produksi (admin)' },
    { name: 'Penjualan', description: 'CRUDS penjualan (admin)' },
    { name: 'User', description: 'CRUDS akun (admin)' },
    { name: 'Laporan', description: 'Ringkasan, laporan keuangan, dan hapus data' },
    { name: CHAT, description: 'Tanya jawab tentang data peternakan' }
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas
  },
  paths: {
    '/auth/register': { post: operasi(AUTH, 'Daftar akun baru', { publik: true, kode: 201, body: ref('RegisterInput'), data: ref('User'), gagal: [400, 409, 429], description: 'Akun baru selalu ber-role user.' }) },
    '/auth/login': { post: operasi(AUTH, 'Login', { publik: true, body: ref('LoginInput'), data: { allOf: [ref('Token'), objek({ user: ref('User') })] }, gagal: [400, 401, 429] }) },
    '/auth/refresh': { post: operasi(AUTH, 'Perbarui access token', { publik: true, body: ref('RefreshInput'), data: ref('Token'), gagal: [400, 401, 429], description: 'Refresh token hanya berlaku satu kali dan diganti dengan yang baru.' }) },
    '/auth/logout': { post: operasi(AUTH, 'Logout', { publik: true, body: ref('RefreshInput'), gagal: [400], description: 'Mencabut refresh token.' }) },
    '/auth/me': {
      get: operasi(AUTH, 'Profil saya', { data: ref('User') }),
      put: operasi(AUTH, 'Ubah profil saya', { body: ref('ProfilInput'), data: ref('User'), gagal: [400] })
    },
    ...cruds('/ternak', { tag: 'Ternak', schema: 'Ternak', kolom: 'kode, jenis, dan status kesehatan', gagalSimpan: [409] }),
    ...cruds('/pakan', { tag: 'Pakan', schema: 'Pakan', kolom: 'nama dan jenis pakan', tanggal: true }),
    ...cruds('/produksi', { tag: 'Produksi', schema: 'Produksi', kolom: 'jenis produk, satuan, dan keterangan', admin: true, tanggal: true }),
    ...cruds('/penjualan', { tag: 'Penjualan', schema: 'Penjualan', kolom: 'item dan pembeli', admin: true, tanggal: true }),
    ...cruds('/users', { tag: 'User', schema: 'User', kolom: 'nama, email, dan nama peternakan', admin: true, gagalSimpan: [409] }),
    '/ringkasan': { get: operasi('Laporan', 'Ringkasan kondisi ternak dan pakan', { data: ref('Ringkasan'), description: 'Akses: admin dan user.' }) },
    '/laporan': { get: operasi('Laporan', 'Laporan keuangan bulanan dan tren 6 bulan', { params: [query('bulan', str('2026-12'), 'Format YYYY-MM; default bulan ini')], data: ref('Laporan'), gagal: [400, 403], description: 'Akses: admin.' }) },
    '/data': { delete: operasi('Laporan', 'Hapus semua data peternakan', { body: objek({ konfirmasi: str('HAPUS SEMUA') }, ['konfirmasi']), gagal: [400, 403], description: 'Akses: admin. Menghapus semua ternak, pakan, produksi, dan penjualan. Tidak dapat dibatalkan.' }) },
    '/chatbot': { post: operasi(CHAT, 'Kirim pertanyaan ke chatbot', { body: objek({ message: str('Ternak mana yang sakit?', { maxLength: 500 }) }, ['message']), data: objek({ reply: str('2 ternak perlu ditangani'), sumber: str('lokal', { enum: ['lokal', 'ai'] }) }), gagal: [400, 429] }) },
    '/chatbot/riwayat': {
      get: operasi(CHAT, '50 pesan terakhir saya', { data: daftar(ref('Chat')) }),
      delete: operasi(CHAT, 'Hapus riwayat chat saya', {})
    }
  }
};

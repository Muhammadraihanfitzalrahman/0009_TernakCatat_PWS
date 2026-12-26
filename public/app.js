const $ = (id) => document.getElementById(id);

// ---- Sesi ----
// Token disimpan di sessionStorage: hilang saat tab ditutup.
const KUNCI = 'ternakcatat-sesi';
let sesi = null;
try { sesi = JSON.parse(sessionStorage.getItem(KUNCI)); } catch { /* penyimpanan diblokir */ }

function simpanSesi(baru) {
  sesi = baru;
  try {
    if (baru) sessionStorage.setItem(KUNCI, JSON.stringify(baru));
    else sessionStorage.removeItem(KUNCI);
  } catch { /* sesi tetap berjalan di memori */ }
}

// ---- Komunikasi dengan API ----
async function kirimPermintaan(path, method, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(sesi && { Authorization: `Bearer ${sesi.accessToken}` })
      },
      body: body && JSON.stringify(body)
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
  }
  return { response, hasil: await response.json().catch(() => ({})) };
}

let sedangRefresh = null;
async function perbaruiToken() {
  const { response, hasil } = await kirimPermintaan('/auth/refresh', 'POST', { refreshToken: sesi.refreshToken });
  if (response.ok) return simpanSesi({ ...sesi, ...hasil.data });
  if (response.status === 401) {
    tampilkanMasuk();
    throw new Error('Sesi berakhir, silakan masuk lagi.');
  }
  throw new Error(hasil.message || 'Gagal memperbarui sesi.');
}

async function api(path, method = 'GET', body) {
  let { response, hasil } = await kirimPermintaan(path, method, body);
  // Access token habis: perbarui sekali dengan refresh token, lalu ulangi permintaan.
  if (response.status === 401 && sesi && !path.startsWith('/auth/log')) {
    sedangRefresh ??= perbaruiToken().finally(() => { sedangRefresh = null; });
    await sedangRefresh;
    ({ response, hasil } = await kirimPermintaan(path, method, body));
  }
  if (!response.ok) {
    throw new Error(hasil.errors?.map((e) => e.message).join(' ') || hasil.message || 'Terjadi kesalahan.');
  }
  return hasil.data;
}

// ---- Masuk dan daftar ----
let modeDaftar = false;

function aturMode(daftar) {
  modeDaftar = daftar;
  $('baris-nama').hidden = !daftar;
  $('tombol-masuk').textContent = daftar ? 'Daftar' : 'Masuk';
  $('ganti-mode').textContent = daftar ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar';
  $('keterangan-masuk').textContent = daftar
    ? 'Buat akun petugas kandang baru.' : 'Masuk untuk bertanya tentang ternak Anda.';
  $('form-masuk').password.autocomplete = daftar ? 'new-password' : 'current-password';
  $('galat-masuk').textContent = '';
}

function tampilkanMasuk() {
  simpanSesi(null);
  aturMode(false);
  $('form-masuk').reset();
  $('pesan').replaceChildren();
  $('halaman-chat').hidden = true;
  $('halaman-masuk').hidden = false;
}

$('ganti-mode').addEventListener('click', () => aturMode(!modeDaftar));

$('form-masuk').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const email = form.email.value.trim();
  const password = form.password.value;
  $('galat-masuk').textContent = '';
  $('tombol-masuk').disabled = true;
  try {
    if (modeDaftar) await api('/auth/register', 'POST', { nama: form.nama.value, email, password });
    simpanSesi(await api('/auth/login', 'POST', { email, password }));
    await tampilkanChat();
  } catch (err) {
    $('galat-masuk').textContent = err.message;
  } finally {
    $('tombol-masuk').disabled = false;
  }
});

// ---- Menampilkan pesan ----
// Teks selalu dimasukkan sebagai text node, sehingga isi pesan tidak pernah dijalankan sebagai HTML.
function isiBaris(elemen, teks) {
  teks.split(/(\*\*[^*]+\*\*)/).forEach((bagian) => {
    const tebal = bagian.startsWith('**') && bagian.length > 4;
    const wadah = tebal ? document.createElement('strong') : elemen;
    (tebal ? bagian.slice(2, -2) : bagian).split(/\b([A-Z]{2,5}-\d{2,5})\b/).forEach((potongan, i) => {
      if (i % 2) {
        const tag = document.createElement('span');
        tag.className = 'eartag';
        tag.textContent = potongan;
        wadah.append(tag);
      } else if (potongan) wadah.append(potongan);
    });
    if (tebal) elemen.append(wadah);
  });
}

function tambahPesan(pengirim, teks, kelas = '') {
  const balon = document.createElement('div');
  balon.className = `balon ${pengirim} ${kelas}`;
  if (pengirim === 'user') balon.textContent = teks;
  else {
    let ul = null;
    teks.split('\n').filter((b) => b.trim()).forEach((baris) => {
      const butir = baris.match(/^\s*[-*] (.*)/);
      if (butir && !ul) { ul = document.createElement('ul'); balon.append(ul); }
      if (!butir) ul = null;
      const elemen = document.createElement(butir ? 'li' : 'p');
      isiBaris(elemen, butir ? butir[1] : baris);
      (ul || balon).append(elemen);
    });
  }
  $('pesan').append(balon);
  $('pesan').scrollTop = $('pesan').scrollHeight;
  return balon;
}

// ---- Chat ----
const SARAN = ['Berapa jumlah ternak saya?', 'Ternak mana yang sakit?', 'Stok pakan', 'Ternak paling berat'];
const SARAN_ADMIN = ['Laba bulan ini', 'Penjualan bulan ini', 'Produksi bulan ini'];

function sapa() {
  tambahPesan('bot', `Halo, ${sesi.user.nama}. Mau cek apa hari ini? Tulis pertanyaan atau kode ternak, atau pilih contoh di bawah.`);
}

async function muatRingkasan() {
  const r = await api('/ringkasan');
  const isi = [
    ['Ternak', `${r.jumlahTernak} ekor`], ['Sehat', r.status.Sehat], ['Perhatian', r.status.Perhatian],
    ['Kritis', r.status.Kritis], ['Stok pakan', `${r.totalStokPakanKg.toLocaleString('id-ID')} kg`]
  ];
  $('ringkasan').replaceChildren(...isi.map(([nama, nilai]) => {
    const baris = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = nama;
    dd.textContent = nilai;
    baris.append(dt, dd);
    return baris;
  }));
}

async function tampilkanChat() {
  const riwayat = await api('/chatbot/riwayat');
  const { user } = sesi;
  $('nama-peternakan').textContent = user.namaPeternakan;
  $('nama-user').textContent = `${user.nama} (${user.role === 'admin' ? 'Admin' : 'User'})`;
  $('saran').replaceChildren(...[...SARAN, ...(user.role === 'admin' ? SARAN_ADMIN : [])].map((teks) => {
    const tombol = document.createElement('button');
    tombol.type = 'button';
    tombol.textContent = teks;
    tombol.addEventListener('click', () => tanya(teks));
    return tombol;
  }));
  $('halaman-masuk').hidden = true;
  $('halaman-chat').hidden = false;
  $('pesan').replaceChildren();
  sapa();
  riwayat.forEach((c) => tambahPesan(c.pengirim, c.pesan));
  $('isi').focus();
  muatRingkasan().catch(() => $('ringkasan').replaceChildren());
}

let menunggu = false;
async function tanya(teks) {
  if (menunggu || !teks.trim()) return;
  menunggu = true;
  $('isi').value = '';
  tambahPesan('user', teks.trim());
  const tunggu = tambahPesan('bot', 'Sedang mengecek catatan…', 'menunggu');
  try {
    const { reply } = await api('/chatbot', 'POST', { message: teks });
    tunggu.remove();
    tambahPesan('bot', reply);
  } catch (err) {
    tunggu.remove();
    if (sesi) {
      tambahPesan('bot', err.message, 'gagal');
      $('isi').value = teks;
    } else $('galat-masuk').textContent = err.message;
  } finally {
    menunggu = false;
  }
}

$('form-chat').addEventListener('submit', (e) => {
  e.preventDefault();
  tanya($('isi').value);
});

$('hapus-riwayat').addEventListener('click', async () => {
  if (!confirm('Hapus semua riwayat chat Anda?')) return;
  try {
    await api('/chatbot/riwayat', 'DELETE');
    $('pesan').replaceChildren();
    sapa();
  } catch (err) {
    if (sesi) tambahPesan('bot', err.message, 'gagal');
  }
});

$('keluar').addEventListener('click', async () => {
  await api('/auth/logout', 'POST', { refreshToken: sesi.refreshToken }).catch(() => {});
  tampilkanMasuk();
});

if (sesi) {
  tampilkanChat().catch((err) => {
    tampilkanMasuk();
    $('galat-masuk').textContent = err.message;
  });
} else tampilkanMasuk();

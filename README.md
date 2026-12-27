# TernakCatat Web Service

REST API pencatatan peternakan (ternak, pakan, produksi, penjualan) lengkap dengan chatbot. Project ini adalah versi web service dari aplikasi Android TernakCatat: nama tabel, nama kolom, aturan hak akses, data contoh, dan rumus laporan mengikuti folder `backend` di aplikasi tersebut.

**Teknologi:** Node.js, Express.js, PostgreSQL (Supabase), Sequelize, JWT, bcrypt, Swagger/OpenAPI, Vercel.

| Tautan | Alamat |
|---|---|
| Aplikasi (Vercel) | _diisi setelah deploy_ |
| Swagger UI | _diisi setelah deploy_, path `/api-docs` |
| ERD (Google Docs) | _diisi_ |
| Use Case Diagram (Google Docs) | _diisi_ |

## Fitur

- Register, login, access token (JWT, 15 menit), refresh token (sekali pakai, 7 hari), dan logout.
- Dua role: **admin** (pemilik) dan **user** (petugas kandang).
- Lima fitur CRUDS (Create, Read, Update, Delete, Search): Ternak, Pakan, Produksi, Penjualan, dan User.
- Ringkasan kondisi ternak, laporan keuangan bulanan, dan tren 6 bulan.
- Chatbot beserta tampilannya di halaman utama (`/`).

| Fitur | admin | user |
|---|:-:|:-:|
| Ternak, Pakan, Ringkasan, Chatbot | ✓ | ✓ |
| Produksi, Penjualan, Laporan, User, Hapus semua data | ✓ | – |

Register umum selalu menghasilkan role `user`. Akun admin dibuat lewat `npm run seed` atau oleh admin lain.

## Menjalankan di komputer lokal

Butuh Node.js 24 dan PostgreSQL.

1. `npm install`
2. Buat database PostgreSQL bernama `ternakcatat`.
3. Salin `.env.example` menjadi `.env`, lalu isi `DB_PASS`, `JWT_SECRET`, `ADMIN_EMAIL`, dan `ADMIN_PASSWORD`.
4. `npm run seed` untuk membuat tabel, akun awal, dan data contoh.
5. `npm run dev`
6. Buka http://localhost:3000 (chatbot) dan http://localhost:3000/api-docs (Swagger).

## Endpoint

Semua path diawali `/api`. Selain register, login, refresh, dan logout, kirim header `Authorization: Bearer <accessToken>`.

| Method | Path | Keterangan |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` | Autentikasi |
| GET, PUT | `/auth/me` | Profil sendiri |
| GET, POST | `/ternak`, `/pakan`, `/produksi`, `/penjualan`, `/users` | Daftar, cari, dan tambah |
| GET, PUT, DELETE | `/ternak/:id`, `/pakan/:id`, dan seterusnya | Detail, ubah, dan hapus |
| GET | `/ringkasan` | Ringkasan ternak dan pakan |
| GET | `/laporan?bulan=2026-12` | Laporan keuangan |
| DELETE | `/data` | Hapus semua data peternakan |
| POST | `/chatbot` | Kirim pertanyaan |
| GET, DELETE | `/chatbot/riwayat` | Lihat dan hapus riwayat chat |

Pencarian: `GET /api/ternak?search=domba&page=1&limit=20`. Pakan, produksi, dan penjualan juga menerima `dari` dan `sampai` (YYYY-MM-DD).

Bentuk response:

```json
{ "success": true, "message": "Data ternak berhasil diambil.", "data": [], "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }
```

## Chatbot

Chatbot mengenali kata kunci dalam pertanyaan, mengambil angkanya langsung dari database, dan mengikuti role yang sedang login. Contoh: "Ternak mana yang sakit?", "cek DOM-001", "stok pakan menipis", "laba bulan lalu".

Jika `GEMINI_API_KEY` diisi, pertanyaan dijawab oleh Google Gemini agar bahasanya lebih bebas. Data ternak, pakan, dan laporan (khusus admin) dan enam pesan chat terakhir ikut dikirim ke Google sebagai konteks; kolom nama pembeli dan data akun tidak. Jika layanan itu gagal, chatbot kembali memakai jawaban lokal.

## Struktur project

```
index.js        titik masuk aplikasi
config/         koneksi database dan seed
models/         model Sequelize dan relasinya
controllers/    menerima request dan mengirim response
services/       logika autentikasi, laporan, dan chatbot
routes/         daftar endpoint
middleware/     autentikasi, role, validasi, rate limit, error
validations/    aturan validasi input
docs/           OpenAPI dan Swagger UI
public/         tampilan chatbot
tests/          tes otomatis
```

## ERD

```mermaid
erDiagram
  tbl_user ||--o{ tbl_ternak : mencatat
  tbl_user ||--o{ tbl_pakan : mencatat
  tbl_user ||--o{ tbl_produksi : mencatat
  tbl_user ||--o{ tbl_penjualan : mencatat
  tbl_user ||--o{ tbl_refresh_token : memiliki
  tbl_user ||--o{ tbl_chat : memiliki
  tbl_ternak ||--o{ tbl_produksi : menghasilkan
  tbl_ternak ||--o{ tbl_penjualan : dijual
  tbl_ternak ||--o{ tbl_ternak_pakan : ""
  tbl_pakan ||--o{ tbl_ternak_pakan : ""
  tbl_user { int id PK
    string nama
    string email UK
    string password
    string namaPeternakan
    enum role }
  tbl_ternak { int id PK
    string kode UK
    string jenis
    int umurBulan
    double beratKg
    string statusKesehatan
    int userId FK }
  tbl_pakan { int id PK
    string namaPakan
    string jenisPakan
    double stokKg
    double hargaPerKg
    date tanggal
    int userId FK }
  tbl_produksi { int id PK
    string jenisProduk
    double jumlah
    string satuan
    date tanggal
    string keterangan
    int ternakId FK
    int userId FK }
  tbl_penjualan { int id PK
    string itemDijual
    double jumlahItem
    double totalHarga
    string pembeli
    date tanggal
    int ternakId FK
    int userId FK }
  tbl_ternak_pakan { int ternakId FK
    int pakanId FK }
  tbl_refresh_token { int id PK
    string tokenHash UK
    datetime expiresAt
    int userId FK }
  tbl_chat { int id PK
    enum pengirim
    text pesan
    int userId FK }
```

## Use Case

```mermaid
flowchart LR
  U([User / Petugas]) --> A[Register, login, logout]
  U --> B[Kelola profil]
  U --> C[Kelola dan cari ternak]
  U --> D[Kelola dan cari pakan]
  U --> E[Lihat ringkasan]
  U --> F[Bertanya ke chatbot]
  G([Admin / Pemilik]) -->|semua akses User| U
  G --> H[Kelola dan cari produksi]
  G --> I[Kelola dan cari penjualan]
  G --> J[Kelola dan cari akun]
  G --> K[Lihat laporan keuangan]
  G --> L[Hapus semua data]
```

## Deploy ke Vercel dengan Supabase

1. Buat project di Supabase. Buka **Connect**, lalu salin connection string **Transaction pooler** (port 6543).
2. Di Supabase, matikan **Data API** (Project Settings). Aplikasi ini tidak memakainya, dan tabel tidak boleh bisa dibaca dari sana.
3. Di komputer lokal, isi `POSTGRES_URL` pada `.env` dengan string tersebut, lalu jalankan `npm run seed`.
4. Import repository GitHub ke Vercel. Tidak perlu mengubah pengaturan build.
5. Isi Environment Variables di Vercel: `POSTGRES_URL`, `JWT_SECRET`, `JWT_EXPIRES`, `REFRESH_EXPIRES_DAYS`, dan jika dipakai `GEMINI_API_KEY`.
6. Deploy, lalu buka `/` dan `/api-docs`.

## Pengujian

`npm test` menjalankan tes yang tidak membutuhkan database. Untuk tes API lengkap, buat database khusus tes (**isinya akan dihapus**) dan isi `TEST_POSTGRES_URL`. Contoh di PowerShell:

```powershell
$env:TEST_POSTGRES_URL = 'postgres://postgres:PASSWORD@localhost:5432/ternak_test'; npm test
```

## Progress mingguan

### Minggu 1 (27 Desember 2026)

- Merancang database dari entitas aplikasi TernakCatat dan menambahkan relasi antar tabel.
- Membuat autentikasi, role, dan lima fitur CRUDS.
- Membuat laporan keuangan, Swagger, chatbot, dan tampilannya.
- Menulis tes otomatis.

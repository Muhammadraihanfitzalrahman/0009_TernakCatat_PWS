const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDatabase = require('./config/db');
const { tidakDitemukan, errorHandler } = require('./middleware/errorMiddleware');

const app = express();
app.set('trust proxy', 1); // Vercel berada di depan aplikasi; diperlukan agar IP client terbaca benar.
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Halaman chatbot dan dokumentasi dapat dibuka tanpa koneksi database.
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.use(require('./docs/swagger'));

// Koneksi dibuat sekali pada request pertama, lalu dipakai ulang.
let koneksi = null;
app.use('/api', async (req, res, next) => {
  try {
    koneksi ??= connectDatabase();
    await koneksi;
  } catch (err) {
    koneksi = null;
    console.error('Koneksi database gagal:', err.message);
    return res.status(503).json({ success: false, message: 'Database belum dapat dihubungi.' });
  }
  next();
});

app.use('/api', require('./routes/api'));
app.use(tidakDitemukan);
app.use(errorHandler);

// Vercel mengimpor app ini langsung, jadi port hanya dibuka di komputer lokal.
if (require.main === module && !process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Chatbot : http://localhost:${port}`);
    console.log(`Swagger : http://localhost:${port}/api-docs`);
  });
}

module.exports = app;

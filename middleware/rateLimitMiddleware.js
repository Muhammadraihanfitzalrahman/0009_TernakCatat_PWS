const { rateLimit } = require('express-rate-limit');

const pembatas = (limit, message, opsi = {}) => rateLimit({
  windowMs: 60 * 1000,
  limit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message },
  ...opsi
});

// Per alamat IP, untuk menahan percobaan tebak password.
const batasAuth = pembatas(20, 'Terlalu banyak percobaan. Coba lagi dalam satu menit.');
// Per akun, untuk menahan spam ke chatbot.
const batasChat = pembatas(20, 'Terlalu banyak pertanyaan. Coba lagi dalam satu menit.', {
  keyGenerator: (req) => `user-${req.user.id}`
});

module.exports = { batasAuth, batasChat };

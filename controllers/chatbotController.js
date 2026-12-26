const db = require('../models');
const ai = require('../services/chatbotAi');
const { jawabLokal } = require('../services/chatbotLokal');

const ambilRiwayat = async (userId, limit) => (await db.Chat.findAll({
  where: { userId }, order: [['id', 'DESC']], limit, attributes: ['id', 'pengirim', 'pesan', 'createdAt']
})).reverse();

async function kirim(req, res) {
  const { message } = req.data;
  let reply;
  let sumber = 'lokal';

  if (ai.aktif()) {
    try {
      reply = await ai.jawabAi(message, req.user, await ambilRiwayat(req.user.id, 6));
      sumber = 'ai';
    } catch (err) {
      // Layanan AI gagal atau kuota habis: tetap jawab dengan chatbot lokal.
      console.error('Chatbot AI gagal:', err.message);
    }
  }
  if (!reply) reply = await jawabLokal(message, req.user);

  await db.Chat.bulkCreate([
    { userId: req.user.id, pengirim: 'user', pesan: message },
    { userId: req.user.id, pengirim: 'bot', pesan: reply }
  ]);
  res.json({ success: true, message: 'Chatbot berhasil menjawab.', data: { reply, sumber } });
}

async function riwayat(req, res) {
  res.json({ success: true, message: 'Riwayat chat berhasil diambil.', data: await ambilRiwayat(req.user.id, 50) });
}

async function hapusRiwayat(req, res) {
  await db.Chat.destroy({ where: { userId: req.user.id } });
  res.json({ success: true, message: 'Riwayat chat berhasil dihapus.' });
}

module.exports = { kirim, riwayat, hapusRiwayat };

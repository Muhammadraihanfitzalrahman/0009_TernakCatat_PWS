// Padanan kategoriStatus() di HalamanHome.kt: Sehat, Perhatian, atau Kritis.
function kategoriStatus(status) {
  const s = status.toLowerCase();
  if (/kritis|sakit|darurat|tidak sehat/.test(s)) return 'Kritis';
  if (/perhatian|sedang|perlu/.test(s)) return 'Perhatian';
  if (s.includes('sehat')) return 'Sehat';
  return 'Kritis';
}

module.exports = kategoriStatus;

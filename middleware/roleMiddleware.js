const AppError = require('../utils/AppError');

// Contoh pemakaian: router.use(authMiddleware, izinkan('admin'))
const izinkan = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    throw new AppError(403, `Akses ditolak. Fitur ini hanya untuk role: ${roles.join(', ')}.`);
  }
  next();
};

module.exports = izinkan;

module.exports = (sequelize, DataTypes) => {
  const RefreshToken = sequelize.define('RefreshToken', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    // Yang disimpan hash-nya, sehingga isi database tidak bisa dipakai untuk login.
    tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    expiresAt: { type: DataTypes.DATE, allowNull: false },
    userId: { type: DataTypes.INTEGER, allowNull: false }
  }, { tableName: 'tbl_refresh_token', updatedAt: false });

  return RefreshToken;
};

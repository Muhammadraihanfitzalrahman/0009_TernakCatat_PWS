module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nama: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    namaPeternakan: { type: DataTypes.STRING, allowNull: false, defaultValue: 'AgroFarm Nusantara' },
    role: { type: DataTypes.ENUM('admin', 'user'), allowNull: false, defaultValue: 'user' }
  }, {
    tableName: 'tbl_user',
    // Hash password tidak pernah ikut terbaca kecuali diminta dengan scope ini.
    defaultScope: { attributes: { exclude: ['password'] } },
    scopes: { denganPassword: {} }
  });

  User.associate = (models) => {
    const pencatat = { foreignKey: 'userId', onDelete: 'SET NULL' };
    User.hasMany(models.Ternak, { ...pencatat, as: 'ternak' });
    User.hasMany(models.Pakan, { ...pencatat, as: 'pakan' });
    User.hasMany(models.Produksi, { ...pencatat, as: 'produksi' });
    User.hasMany(models.Penjualan, { ...pencatat, as: 'penjualan' });
    User.hasMany(models.RefreshToken, { foreignKey: 'userId', onDelete: 'CASCADE' });
    User.hasMany(models.Chat, { foreignKey: 'userId', onDelete: 'CASCADE' });
  };

  return User;
};

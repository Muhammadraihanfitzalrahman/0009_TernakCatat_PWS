module.exports = (sequelize, DataTypes) => {
  const Ternak = sequelize.define('Ternak', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    kode: { type: DataTypes.STRING, allowNull: false, unique: true },
    jenis: { type: DataTypes.STRING, allowNull: false },
    umurBulan: { type: DataTypes.INTEGER, allowNull: false },
    beratKg: { type: DataTypes.DOUBLE, allowNull: false },
    statusKesehatan: { type: DataTypes.STRING, allowNull: false, defaultValue: 'Sehat' },
    userId: { type: DataTypes.INTEGER, allowNull: true }
  }, { tableName: 'tbl_ternak' });

  Ternak.associate = (models) => {
    Ternak.belongsTo(models.User, { foreignKey: 'userId', as: 'pencatat', onDelete: 'SET NULL' });
    Ternak.hasMany(models.Produksi, { foreignKey: 'ternakId', as: 'produksi', onDelete: 'SET NULL' });
    Ternak.hasMany(models.Penjualan, { foreignKey: 'ternakId', as: 'penjualan', onDelete: 'SET NULL' });
    Ternak.belongsToMany(models.Pakan, {
      through: 'tbl_ternak_pakan', foreignKey: 'ternakId', otherKey: 'pakanId', as: 'pakan'
    });
  };

  return Ternak;
};

module.exports = (sequelize, DataTypes) => {
  const Produksi = sequelize.define('Produksi', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    jenisProduk: { type: DataTypes.STRING, allowNull: false },
    jumlah: { type: DataTypes.DOUBLE, allowNull: false },
    satuan: { type: DataTypes.STRING, allowNull: false },
    tanggal: { type: DataTypes.DATEONLY, allowNull: false },
    keterangan: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
    ternakId: { type: DataTypes.INTEGER, allowNull: true },
    userId: { type: DataTypes.INTEGER, allowNull: true }
  }, { tableName: 'tbl_produksi' });

  Produksi.associate = (models) => {
    Produksi.belongsTo(models.User, { foreignKey: 'userId', as: 'pencatat', onDelete: 'SET NULL' });
    Produksi.belongsTo(models.Ternak, { foreignKey: 'ternakId', as: 'ternak', onDelete: 'SET NULL' });
  };

  return Produksi;
};

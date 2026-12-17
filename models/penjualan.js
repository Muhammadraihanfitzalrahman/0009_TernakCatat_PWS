module.exports = (sequelize, DataTypes) => {
  const Penjualan = sequelize.define('Penjualan', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    itemDijual: { type: DataTypes.STRING, allowNull: false },
    jumlahItem: { type: DataTypes.DOUBLE, allowNull: false },
    totalHarga: { type: DataTypes.DOUBLE, allowNull: false },
    pembeli: { type: DataTypes.STRING, allowNull: false },
    tanggal: { type: DataTypes.DATEONLY, allowNull: false },
    ternakId: { type: DataTypes.INTEGER, allowNull: true },
    userId: { type: DataTypes.INTEGER, allowNull: true }
  }, { tableName: 'tbl_penjualan' });

  Penjualan.associate = (models) => {
    Penjualan.belongsTo(models.User, { foreignKey: 'userId', as: 'pencatat', onDelete: 'SET NULL' });
    Penjualan.belongsTo(models.Ternak, { foreignKey: 'ternakId', as: 'ternak', onDelete: 'SET NULL' });
  };

  return Penjualan;
};

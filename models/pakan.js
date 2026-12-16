module.exports = (sequelize, DataTypes) => {
  const Pakan = sequelize.define('Pakan', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    namaPakan: { type: DataTypes.STRING, allowNull: false },
    jenisPakan: { type: DataTypes.STRING, allowNull: false },
    stokKg: { type: DataTypes.DOUBLE, allowNull: false },
    hargaPerKg: { type: DataTypes.DOUBLE, allowNull: false },
    tanggal: { type: DataTypes.DATEONLY, allowNull: false },
    userId: { type: DataTypes.INTEGER, allowNull: true }
  }, { tableName: 'tbl_pakan' });

  Pakan.associate = (models) => {
    Pakan.belongsTo(models.User, { foreignKey: 'userId', as: 'pencatat', onDelete: 'SET NULL' });
    Pakan.belongsToMany(models.Ternak, {
      through: 'tbl_ternak_pakan', foreignKey: 'pakanId', otherKey: 'ternakId', as: 'ternak'
    });
  };

  return Pakan;
};

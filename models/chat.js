module.exports = (sequelize, DataTypes) => {
  const Chat = sequelize.define('Chat', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    pengirim: { type: DataTypes.ENUM('user', 'bot'), allowNull: false },
    pesan: { type: DataTypes.TEXT, allowNull: false },
    userId: { type: DataTypes.INTEGER, allowNull: false }
  }, { tableName: 'tbl_chat', updatedAt: false });

  return Chat;
};

const Sequelize = require('sequelize');
const pg = require('pg');
const config = require('../config/config');

// POSTGRES_URL (Supabase) diutamakan; jika kosong memakai database lokal.
let sequelize;
if (process.env.POSTGRES_URL) {
  const url = new URL(process.env.POSTGRES_URL);
  url.searchParams.delete('sslmode');
  sequelize = new Sequelize(url.toString(), { ...config.production, dialectModule: pg });
} else {
  const { database, username, password } = config.development;
  sequelize = new Sequelize(database, username, password, { ...config.development, dialectModule: pg });
}

const db = {};
[
  require('./user'),
  require('./refreshToken'),
  require('./ternak'),
  require('./pakan'),
  require('./produksi'),
  require('./penjualan'),
  require('./chat')
].forEach((buatModel) => {
  const model = buatModel(sequelize, Sequelize.DataTypes);
  db[model.name] = model;
});

Object.values(db).forEach((model) => model.associate && model.associate(db));

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;

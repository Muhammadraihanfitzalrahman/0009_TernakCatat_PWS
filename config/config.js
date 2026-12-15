require('dotenv').config({ quiet: true });

const umum = { dialect: 'postgres', logging: false, pool: { max: 3, min: 0, idle: 10000, acquire: 20000 } };

// Database lokal
const development = {
  ...umum,
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_DATABASE,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT
};

// Database online (Supabase) lewat POSTGRES_URL
const production = {
  ...umum,
  use_env_variable: 'POSTGRES_URL',
  dialectOptions: { ssl: { require: true, rejectUnauthorized: false } }
};

module.exports = { development, production };

require('dotenv').config();
const mysql = require('mysql2/promise');
let pool;
function getPool() {
  if (!pool) {
    const required = ['MYSQL_HOST','MYSQL_USERNAME','MYSQL_PSWD','MYSQL_DB','MYSQL_PORT'];
    if (required.some(key => !process.env[key])) throw new Error('Database configuration missing');
    const tls = process.env.MYSQL_SSL === 'true';
    if ((process.env.VERCEL || process.env.NODE_ENV === 'production') && !tls) throw new Error('Database TLS is required in production');
    pool = mysql.createPool({
      host: process.env.MYSQL_HOST, user: process.env.MYSQL_USERNAME,
      password: process.env.MYSQL_PSWD, database: process.env.MYSQL_DB,
      port: Number(process.env.MYSQL_PORT),
      ssl: tls ? { rejectUnauthorized: true, verifyIdentity: true } : undefined,
      waitForConnections: true, connectionLimit: 4, queueLimit: 20,
      connectTimeout: 10000, multipleStatements: false
    });
  }
  return pool;
}
async function query(sql, binding = []) {
  const [rows] = await getPool().execute(sql, binding);
  return rows;
}
module.exports = { getPool, query };

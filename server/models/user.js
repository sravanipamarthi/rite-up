const db = require('./db_connect');
const { hashPassword, verifyPassword, error, validateRegistration } = require('../lib/security');
const publicFields = 'UserId, FirstName, LastName, Username';
function createModel(query = db.query) {
  async function getById(id) {
    const rows = await query('SELECT ' + publicFields + ' FROM User WHERE UserId = ?', [id]);
    return rows[0] || null;
  }
  async function login(data = {}) {
    if (typeof data.username !== 'string' || typeof data.password !== 'string' || data.username.length > 255 || data.password.length > 128) throw error(401, 'Invalid username or password.');
    const login = data.username.trim();
    const rows = await query('SELECT ' + publicFields + ', Password FROM User WHERE Username = ? OR Email = ? LIMIT 1', [login, login]);
    const user = rows[0];
    // Perform password derivation even if the user is not found.
    const dummy = 'scrypt$' + '0'.repeat(32) + '$' + '0'.repeat(128);
    if (!await verifyPassword(data.password, user?.Password || dummy) || !user) throw error(401, 'Invalid username or password.');
    const { Password, ...safeUser } = user;
    return safeUser;
  }
  async function register(data) {
    const user = validateRegistration(data);
    const hash = await hashPassword(user.password);
    try {
      const result = await query('INSERT INTO User (FirstName, LastName, Username, Email, Password) VALUES (?, ?, ?, ?, ?)', [user.first,user.last,user.username,user.email,hash]);
      return getById(result.insertId);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw error(409, 'Username or email already exists.');
      throw e;
    }
  }
  return { getById, login, register };
}
module.exports = { ...createModel(), createModel };

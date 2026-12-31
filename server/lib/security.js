const { randomBytes, scrypt, timingSafeEqual, createHmac } = require('node:crypto');
const { promisify } = require('node:util');
const derive = promisify(scrypt);
const SESSION_TTL = 5 * 60 * 60;
const COOKIE = 'riteup_session';
async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64);
  return 'scrypt$' + salt + '$' + key.toString('hex');
}
async function verifyPassword(password, encoded) {
  const match = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(encoded || '');
  if (!match) return false;
  const key = await derive(password, match[1], 64);
  return timingSafeEqual(key, Buffer.from(match[2], 'hex'));
}
function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return secret;
}
function sign(payload, secret) {
  return createHmac('sha256', secret).update(payload).digest('base64url');
}
function issueSession(id, secret = getSecret(), now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ id, exp: Math.floor(now / 1000) + SESSION_TTL })).toString('base64url');
  return payload + '.' + sign(payload, secret);
}
function readSession(token, secret, now = Date.now()) {
  try {
    if (typeof token !== 'string' || token.length > 512) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = Buffer.from(sign(payload, secret || getSecret()));
    const actual = Buffer.from(sig);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return Number.isSafeInteger(data.id) && data.id > 0 && data.exp > Math.floor(now / 1000) ? data.id : null;
  } catch { return null; }
}
function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production' || !!process.env.VERCEL, sameSite: 'lax', path: '/' };
}
function sessionMiddleware(req, res, next) {
  req.userId = readSession(req.cookies[COOKIE]);
  next();
}
function requireUser(req, res, next) {
  if (!req.userId) return res.status(401).json({ message: 'Please sign in first.' });
  next();
}
function error(status, message) { return Object.assign(new Error(message), { status }); }
function validateRegistration(data = {}) {
  const first = typeof data.firstname === 'string' ? data.firstname.trim() : '';
  const last = typeof data.lastname === 'string' ? data.lastname.trim() : '';
  const username = typeof data.username === 'string' ? data.username.trim() : '';
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  const password = data.password;
  if (!first || !last || first.length > 100 || last.length > 100) throw error(400, 'Enter both names (up to 100 characters each).');
  if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) throw error(400, 'Username must have 3–30 letters, numbers or underscores.');
  if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw error(400, 'Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) throw error(400, 'Choose a password of 12–128 characters.');
  return { first, last, username, email, password };
}
function validateContent(content) {
  if (typeof content !== 'string' || !content.trim() || content.length > 4000) throw error(400, 'Write between 1 and 4,000 characters.');
  return content.trim();
}
function validateId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw error(400, 'Invalid post ID.');
  return id;
}
module.exports = { hashPassword, verifyPassword, issueSession, readSession, cookieOptions, sessionMiddleware, requireUser, validateRegistration, validateContent, validateId, error, COOKIE, SESSION_TTL, getSecret };

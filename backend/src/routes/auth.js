const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { setAuthCookie, clearAuthCookie } = require('../auth/token');

const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;

//compared against when the email doesn't exist, so login takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

function publicUser(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    display_name: row.display_name,
  };
}

router.post('/signup', async (req, res, next) => {
  const { email, username, password, display_name } = req.body || {};

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim()) || email.length > 254) {
    return res.status(400).json({ error: 'Enter a valid email address' });
  }
  if (typeof username !== 'string' || !USERNAME_PATTERN.test(username)) {
    return res.status(400).json({ error: 'Username must be 3 to 30 letters, numbers, or underscores' });
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'Password must be 8 to 72 characters' });
  }
  const name = typeof display_name === 'string' && display_name.trim()
    ? display_name.trim().slice(0, 60)
    : username;

  let client;
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    client = await pool.connect();

    // A transaction: the users row and the students row are both created, or neither is.
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO users (email, username, password_hash, role)
       VALUES ($1, $2, $3, 'student')
       RETURNING id, email, username, role`,
      [email.trim(), username, passwordHash]
    );
    const user = { ...rows[0], display_name: name };
    await client.query(
      'INSERT INTO students (user_id, display_name) VALUES ($1, $2)',
      [user.id, name]
    );
    await client.query('COMMIT');

    setAuthCookie(res, user);
    res.status(201).json(publicUser(user));
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') { //unique violation
      return res.status(409).json({ error: 'That email or username is already taken' });
    }
    next(err);
  } finally {
    if (client) client.release();
  }
});

router.post('/login', async (req, res, next) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.email, u.username, u.role, u.password_hash, s.display_name
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       WHERE u.email = $1`,
      [email.trim()]
    );
    const user = rows[0];
    const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !passwordOk) {
      // Same message for "no such email" and "wrong password", on purpose.
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    setAuthCookie(res, user);
    res.json(publicUser(user));
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

module.exports = router;
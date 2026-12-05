const pool = require('../db');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

//TEMPORARY stand-in for login, to be replaced by real auth.
//the caller names a user with an "x-user-id" header. Local testing only.
async function requireAuth(req, res, next) {
  if (process.env.NODE_ENV === 'production') {
    return res.status(500).json({ error: 'Fake auth must not run in production' });
  }
  try {
    const id = req.get('x-user-id');
    if (!id || !UUID_PATTERN.test(id)) {
      return res.status(401).json({ error: 'Not logged in' });
    }
    const { rows } = await pool.query('SELECT id, role FROM users WHERE id = $1', [id]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Not logged in' });
    }
    req.user = rows[0]; //{ id, role }
    next();
  } catch (err) {
    next(err);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admins only' });
  }
  next();
}

module.exports = { requireAuth, requireAdmin };
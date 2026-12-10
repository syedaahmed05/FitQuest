//Creates the admin account from ADMIN_EMAIL and ADMIN_PASSWORD if it doesn't exist yet.
//Runs on every start (see "start" in package.json). Safe to run again and again:
//if the admin already exists, nothing changes.
//An admin is a users row with role 'admin' plus an admins row, and no students row
//(so they can't edit a profile or log workouts, and they don't show on the leaderboard).
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;

async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';
  const username = (process.env.ADMIN_USERNAME || 'admin').trim();

  if (!email && !password) {
    console.log('ensure-admin: ADMIN_EMAIL and ADMIN_PASSWORD not set, skipping.');
    return;
  }
  //Problems with the settings are logged but don't stop the site from starting.
  if (!EMAIL_PATTERN.test(email)) {
    console.warn('ensure-admin: ADMIN_EMAIL is missing or not a valid email, skipping.');
    return;
  }
  if (password.length < 8 || password.length > 72) {
    console.warn('ensure-admin: ADMIN_PASSWORD must be 8 to 72 characters, skipping.');
    return;
  }
  if (!USERNAME_PATTERN.test(username)) {
    console.warn('ensure-admin: ADMIN_USERNAME must be 3 to 30 letters, numbers, or underscores, skipping.');
    return;
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    const existing = await client.query('SELECT id, role FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      if (existing.rows[0].role === 'admin') {
        console.log('ensure-admin: admin account already exists.');
      } else {
        //Never turn an existing student into an admin: that could be a typo in ADMIN_EMAIL.
        console.warn('ensure-admin: ADMIN_EMAIL belongs to an existing student account, leaving it unchanged.');
      }
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    //A transaction: the users row and the admins row are both created, or neither is.
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO users (email, username, password_hash, role)
       VALUES ($1, $2, $3, 'admin') RETURNING id`,
      [email, username, passwordHash]
    );
    await client.query('INSERT INTO admins (user_id) VALUES ($1)', [rows[0].id]);
    await client.query('COMMIT');
    console.log(`ensure-admin: created admin account "${username}".`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') { //unique violation: the username is taken
      console.warn(`ensure-admin: username "${username}" is already taken. Set ADMIN_USERNAME to a different one.`);
      return;
    }
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

ensureAdmin().catch((err) => {
  console.error('ensure-admin failed:', err);
  process.exit(1);
});

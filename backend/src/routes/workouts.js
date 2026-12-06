const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth); //every route in this file needs a logged-in user

//returns a valid time zone name (like 'America/Detroit'), or null if it's invalid.
async function resolveTimeZone(value) {
  if (!value) return 'UTC';
  if (typeof value !== 'string' || value.length > 64) return null;
  const { rowCount } = await pool.query(
    'SELECT 1 FROM pg_timezone_names WHERE name = $1',
    [value]
  );
  return rowCount ? value : null;
}

//'YYYY-MM-DD' for the day that was `offset` days ago in the given time zone.
function dayString(offset, tz) {
  return new Date(Date.now() - offset * 86400000).toLocaleDateString('en-CA', { timeZone: tz });
}

//log a workout
router.post('/', async (req, res, next) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can log workouts' });
  }
  const { type, duration_min, distance_mi } = req.body || {};

  if (typeof type !== 'string' || !type.trim() || type.length > 50) {
    return res.status(400).json({ error: 'Choose a workout type' });
  }
  const duration = Number(duration_min);
  if (!Number.isInteger(duration) || duration < 1 || duration > 999) {
    return res.status(400).json({ error: 'Minutes must be a whole number from 1 to 999' });
  }
  let distance = null;
  if (distance_mi !== undefined && distance_mi !== null && distance_mi !== '') {
    distance = Number(distance_mi);
    if (!Number.isFinite(distance) || distance < 0 || distance > 9999) {
      return res.status(400).json({ error: 'Distance must be between 0 and 9999 miles' });
    }
  }

  try {
    // One statement: look up the type by name, insert the workout, return it.
    const { rows } = await pool.query(
      `WITH ins AS (
         INSERT INTO workouts (student_id, workout_type_id, duration_min, distance_mi)
         SELECT $1::uuid, id, $3::int, $4::numeric
         FROM workout_types
         WHERE lower(name) = lower($2)
         RETURNING id, workout_type_id, duration_min, distance_mi, logged_at
       )
       SELECT ins.id, wt.name AS type, ins.duration_min,
              ins.distance_mi::float8 AS distance_mi, ins.logged_at
       FROM ins
       JOIN workout_types wt ON wt.id = ins.workout_type_id`,
      [req.user.id, type.trim(), duration, distance]
    );
    if (rows.length === 0) {
      return res.status(400).json({ error: 'Unknown workout type' });
    }
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// everything the dashboard shows: streak, last-7-days totals, daily minutes, recent workouts.
//optional: ?tz=America/Detroit so "today" matches the user's clock.
router.get('/', async (req, res, next) => {
  try {
    const tz = await resolveTimeZone(req.query.tz);
    if (!tz) {
      return res.status(400).json({ error: 'Unknown time zone' });
    }
    const id = req.user.id;

    const [recent, daily, activeDays] = await Promise.all([
      pool.query(
        `SELECT w.id, wt.name AS type, w.duration_min,
                w.distance_mi::float8 AS distance_mi, w.logged_at
         FROM workouts w
         JOIN workout_types wt ON wt.id = w.workout_type_id
         WHERE w.student_id = $1
         ORDER BY w.logged_at DESC
         LIMIT 20`,
        [id]
      ),
      pool.query(
        `SELECT d.day::text AS day,
                COALESCE(SUM(w.duration_min), 0)::int AS minutes,
                COUNT(w.id)::int AS workouts
         FROM (
           SELECT ((now() AT TIME ZONE $2)::date - n) AS day
           FROM generate_series(0, 6) AS n
         ) d
         LEFT JOIN workouts w
           ON w.student_id = $1
          AND (w.logged_at AT TIME ZONE $2)::date = d.day
         GROUP BY d.day
         ORDER BY d.day`,
        [id, tz]
      ),
      pool.query(
        `SELECT DISTINCT (logged_at AT TIME ZONE $2)::date::text AS day
         FROM workouts
         WHERE student_id = $1 AND logged_at >= now() - interval '90 days'`,
        [id, tz]
      ),
    ]);

    //streak: consecutive days with a workout. It stays alive if you haven't worked out yet today.
    const days = new Set(activeDays.rows.map((r) => r.day));
    let offset = days.has(dayString(0, tz)) ? 0 : 1;
    let streak = 0;
    while (days.has(dayString(offset, tz))) {
      streak += 1;
      offset += 1;
    }

    res.json({
      streak,
      week: {
        workouts: daily.rows.reduce((sum, r) => sum + r.workouts, 0),
        minutes: daily.rows.reduce((sum, r) => sum + r.minutes, 0),
      },
      daily: daily.rows,   //7 entries, oldest first: { day, minutes, workouts }
      recent: recent.rows, //newest first, up to 20
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
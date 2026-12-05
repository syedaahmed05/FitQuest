const express = require('express');
const pool = require('../db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT u.username, s.display_name,
             SUM(w.duration_min)::int AS total_minutes,
             COUNT(w.id)::int AS workouts
      FROM workouts w
      JOIN students s ON s.user_id = w.student_id
      JOIN users u ON u.id = s.user_id
      WHERE w.logged_at >= now() - interval '7 days'
      GROUP BY u.id, u.username, s.display_name
      ORDER BY total_minutes DESC
      LIMIT 10
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
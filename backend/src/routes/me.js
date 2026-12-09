const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function isBlank(value) {
  return value === undefined || value === null || value === '';
}

async function loadProfile(userId) {
  const { rows } = await pool.query(
    `SELECT u.id, u.username, u.email, u.role,
            s.display_name, s.height_in,
            s.goal_weight_lb::float8 AS goal_weight_lb,
            s.fitness_goals
     FROM users u
     LEFT JOIN students s ON s.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  return rows[0] || null;
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const profile = await loadProfile(req.user.id);
    if (!profile) {
      return res.status(401).json({ error: 'Not logged in' });
    }
    res.json(profile);
  } catch (err) {
    next(err);
  }
});

//update the logged in student's profile. Replaces all four editable fields.
router.put('/', requireAuth, async (req, res, next) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students have a profile to edit' });
  }
  const body = req.body || {};

  const name = typeof body.display_name === 'string' ? body.display_name.trim() : '';
  if (!name || name.length > 60) {
    return res.status(400).json({ error: 'Name must be 1 to 60 characters' });
  }

  let height = null;
  if (!isBlank(body.height_in)) {
    height = Number(body.height_in);
    if (!Number.isInteger(height) || height < 24 || height > 96) {
      return res.status(400).json({ error: 'Height must be between 24 and 96 inches' });
    }
  }

  let weight = null;
  if (!isBlank(body.goal_weight_lb)) {
    weight = Number(body.goal_weight_lb);
    if (!Number.isFinite(weight) || weight < 50 || weight > 700) {
      return res.status(400).json({ error: 'Goal weight must be between 50 and 700 pounds' });
    }
  }

  let goals = null;
  if (!isBlank(body.fitness_goals)) {
    if (typeof body.fitness_goals !== 'string' || body.fitness_goals.length > 500) {
      return res.status(400).json({ error: 'Goals must be 500 characters or fewer' });
    }
    goals = body.fitness_goals.trim() || null;
  }

  try {
    const { rowCount } = await pool.query(
      `UPDATE students
       SET display_name = $2, height_in = $3, goal_weight_lb = $4, fitness_goals = $5
       WHERE user_id = $1`,
      [req.user.id, name, height, weight, goals]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    res.json(await loadProfile(req.user.id));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
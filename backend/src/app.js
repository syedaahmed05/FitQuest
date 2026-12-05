const path = require('path');
const express = require('express');
const errorHandler = require('./middleware/errorHandler');
const leaderboardRoutes = require('./routes/leaderboard');

const app = express();

app.use(express.json()); //lets routes read JSON request bodies
app.use(express.static(path.join(__dirname, '../../docs'))); //the frontend

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/leaderboard', leaderboardRoutes);
// Next: app.use('/api/auth', authRoutes); app.use('/api/workouts', workoutRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler); // must be last

module.exports = app;
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const errorHandler = require('./middleware/errorHandler');
const leaderboardRoutes = require('./routes/leaderboard');
const authRoutes = require('./routes/auth');
const meRoutes = require('./routes/me');
const workoutRoutes = require('./routes/workouts');

const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, '../../docs')));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/me', meRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/workouts', workoutRoutes);


app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use(errorHandler); // must be last

module.exports = app;
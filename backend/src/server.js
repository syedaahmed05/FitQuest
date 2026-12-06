const app = require('./app');

const PORT = process.env.PORT || 3000;

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32 || secret.startsWith('change_me')) {
  console.error('JWT_SECRET is missing or too weak. Set a random value of at least 32 characters.');
  process.exit(1);
}

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
//any route that calls next(err) lands here
function errorHandler(err, req, res, next) {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
}

module.exports = errorHandler;
const AppError = require('../utils/AppError');

// Runs when no route matched the request.
function notFound(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Express recognises an error handler by its 4 parameters.
// Every error in the app ends up here, so all error responses look the same.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  // AppError uses statusCode; Express's JSON parser uses status (400 bad JSON, 413 too large).
  const status = err.statusCode || err.status || 500;

  if (status >= 500) console.error(err);  // log real server bugs only

  res.status(status).json({
    error: {
      // Never leak internal details of a 500 to the client.
      message: status >= 500 ? 'Internal server error' : err.message,
      ...(err.details && { details: err.details }),
    },
  });
}

module.exports = { notFound, errorHandler };

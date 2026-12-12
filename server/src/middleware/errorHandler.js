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

  // Our own AppErrors are deliberate and safe to show (e.g. 503 "AI service unavailable").
  // Anything else with a 5xx is an unexpected bug: log it, but never leak details.
  const expose = err instanceof AppError || status < 500;
  if (!expose) console.error(err);

  res.status(status).json({
    error: {
      message: expose ? err.message : 'Internal server error',
      ...(expose && err.details && { details: err.details }),
    },
  });
}

module.exports = { notFound, errorHandler };

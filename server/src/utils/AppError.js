class AppError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;  // e.g. 400, 401, 404
    this.details = details;        // optional extra info (e.g. validation errors)
  }
}

module.exports = AppError;

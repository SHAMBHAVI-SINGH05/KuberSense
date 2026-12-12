const AppError = require('../utils/AppError');

// validate(schema) returns a middleware that checks req.body against a zod schema.
// Bad input never reaches the controller: it becomes a 422 with per-field messages.
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.') || '(body)',
        message: i.message,
      }));
      return next(new AppError(422, 'Validation failed', details));
    }
    req.body = result.data; // the cleaned version (trimmed, lowercased email, ...)
    next();
  };
}

module.exports = validate;

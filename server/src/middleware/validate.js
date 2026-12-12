const AppError = require('../utils/AppError');

// validate(schema) returns a middleware that checks req.body (or req.query)
// against a zod schema. Bad input never reaches the controller: it becomes a
// 422 with per-field messages.
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.') || `(${source})`,
        message: i.message,
      }));
      return next(new AppError(422, 'Validation failed', details));
    }
    if (source === 'body') {
      req.body = result.data; // the cleaned version (trimmed, defaults applied...)
    } else {
      // In Express 5 req.query is read-only, so cleaned query values go here.
      req.validated = { ...req.validated, [source]: result.data };
    }
    next();
  };
}

module.exports = validate;

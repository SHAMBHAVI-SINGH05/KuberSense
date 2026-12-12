const User = require('../models/User');
const AppError = require('../utils/AppError');
const { COOKIE_NAME, verifyToken } = require('../utils/token');

// Put this before any route that needs a logged-in user.
// On success it sets req.user; otherwise the request stops with 401.
async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next(new AppError(401, 'Not authenticated'));

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(new AppError(401, 'Session expired or invalid. Please log in again.'));
  }

  // The token could belong to a user who was deleted after logging in.
  const user = await User.findById(payload.sub);
  if (!user) return next(new AppError(401, 'Not authenticated'));

  req.user = user;
  next();
}

module.exports = requireAuth;

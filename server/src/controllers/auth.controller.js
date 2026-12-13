const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const { signToken, setAuthCookie, clearAuthCookie } = require('../utils/token');

// Cost factor: each +1 doubles the work needed to hash (and to brute-force) a password.
// Tests use a low value only so they run fast.
const SALT_ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;

// POST /api/auth/register
async function register(req, res) {
  const { name, email, password } = req.body; // already validated + cleaned by zod

  if (await User.exists({ email })) {
    throw new AppError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (err) {
    // Two sign-ups with the same email at the same instant: the unique index catches it.
    if (err.code === 11000) throw new AppError(409, 'An account with this email already exists');
    throw err;
  }

  setAuthCookie(res, signToken(user.id));
  res.status(201).json({ user });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordOk = user ? await bcrypt.compare(password, user.passwordHash) : false;

  // Same message for "no such email" and "wrong password",
  // so attackers can't use login to discover which emails have accounts.
  if (!passwordOk) throw new AppError(401, 'Invalid email or password');

  setAuthCookie(res, signToken(user.id));
  res.json({ user });
}

// POST /api/auth/logout
function logout(req, res) {
  clearAuthCookie(res);
  res.status(204).end();
}

// GET /api/auth/me  (requireAuth runs first and sets req.user)
function me(req, res) {
  res.json({ user: req.user });
}

// PATCH /api/auth/me — change the display name
async function updateProfile(req, res) {
  req.user.name = req.body.name;
  await req.user.save();
  res.json({ user: req.user });
}

// PUT /api/auth/password — needs the current password, so an unlocked laptop isn't enough
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError(422, 'Validation failed', [{ field: 'currentPassword', message: 'Current password is wrong' }]);
  }
  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await user.save();
  res.status(204).end();
}

module.exports = { register, login, logout, me, updateProfile, changePassword };

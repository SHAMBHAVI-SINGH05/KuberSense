const express = require('express');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { registerSchema, loginSchema, updateProfileSchema, changePasswordSchema } = require('../validators/auth.schema');
const { register, login, logout, me, updateProfile, changePassword } = require('../controllers/auth.controller');

const router = express.Router();

// Each request passes through the functions left to right:
// rate limit → validate body → controller.
router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);
router.patch('/me', requireAuth, validate(updateProfileSchema), updateProfile);
router.put('/password', authLimiter, requireAuth, validate(changePasswordSchema), changePassword);

module.exports = router;

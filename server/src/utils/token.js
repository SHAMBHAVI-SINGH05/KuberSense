const jwt = require('jsonwebtoken');
const env = require('../config/env');

const COOKIE_NAME = 'token';

// A JWT is a signed note saying "this is user <id>, valid until <exp>".
// Anyone can read it, but only someone with JWT_SECRET can create a valid one.
function signToken(userId) {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

// Throws if the signature is wrong or the token has expired.
function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}

function baseCookieOptions() {
  return {
    httpOnly: true,                          // page JavaScript can't read it (protects against XSS theft)
    secure: env.NODE_ENV === 'production',   // HTTPS-only in production; localhost uses http
    sameSite: 'strict',                      // not sent on requests coming from other sites (CSRF protection)
    path: '/',
  };
}

function setAuthCookie(res, token) {
  const { exp } = jwt.decode(token);         // exp = expiry in seconds since 1970
  res.cookie(COOKIE_NAME, token, {
    ...baseCookieOptions(),
    expires: new Date(exp * 1000),           // cookie dies at the same moment as the token
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, baseCookieOptions());
}

module.exports = { COOKIE_NAME, signToken, verifyToken, setAuthCookie, clearAuthCookie };

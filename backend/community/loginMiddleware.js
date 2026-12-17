// The login cookie and the requireLogin check for protected routes.
// After logging in, the browser keeps a signed token (a JWT) in a cookie.
// readUser checks the token's signature. requireLogin refuses the request
// with 401 when there is no valid token.

const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { httpError } = require("../errors");

const COOKIE_NAME = "akhbaar_token";
const TOKEN_LIFETIME = "7d";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// The secret that signs tokens. Set JWT_SECRET in .env so logins survive a
// restart. Without it, a random secret is made each time the server starts.
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");

// Called after sign up and log in: makes a token and puts it in a cookie.
function setLoginCookie(res, user) {
  const tokenData = { id: user._id.toString(), name: user.name };
  const token = jwt.sign(tokenData, JWT_SECRET, { expiresIn: TOKEN_LIFETIME });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,                                // page JavaScript can't read it (protects against XSS)
    sameSite: "lax",                               // not sent on requests from other sites (protects against CSRF)
    secure: process.env.NODE_ENV === "production", // HTTPS only when deployed
    maxAge: WEEK_MS,
  });
}

function clearLoginCookie(res) {
  res.clearCookie(COOKIE_NAME);
}

// Returns the logged-in user from the cookie, or null.
function readUser(req) {
  const token = req.cookies[COOKIE_NAME];
  if (!token) return null;
  try {
    const { id, name } = jwt.verify(token, JWT_SECRET); // throws if the signature is wrong
    return { id, name };
  } catch {
    return null; // expired or tampered with
  }
}

// Middleware: only lets the request through if the user is logged in.
function requireLogin(req, res, next) {
  const user = readUser(req);
  if (!user) throw httpError(401, "Please log in first.");
  req.user = user; // the route can now see who is logged in
  next();
}

if (!process.env.JWT_SECRET) {
  console.warn("[auth] JWT_SECRET not set in .env: everyone is logged out when the server restarts");
}

module.exports = { setLoginCookie, clearLoginCookie, readUser, requireLogin };

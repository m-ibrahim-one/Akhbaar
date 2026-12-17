// Login check for protected routes (create, edit, delete).
// After logging in, the browser holds a signed token (JWT) in a cookie.
// This middleware reads that cookie and checks the signature. If it's valid,
// it puts the user on req.user; if not, the request is refused with 401.
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { httpError } = require("../errors");

// The secret that signs tokens. Set JWT_SECRET in .env so logins survive a
// restart; without it a random one is made each time the server starts.
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");
if (!process.env.JWT_SECRET) console.warn("[auth] JWT_SECRET not set in .env: everyone is logged out when the server restarts");

const COOKIE = "akhbaar_token";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// Called after sign up / log in: create a token and put it in a cookie.
function setLoginCookie(res, user) {
  const token = jwt.sign({ id: user._id.toString(), name: user.name }, JWT_SECRET, { expiresIn: "7d" });
  res.cookie(COOKIE, token, {
    httpOnly: true,                                  // page JavaScript can't read it (protects against XSS)
    sameSite: "lax",                                 // not sent on requests from other sites (protects against CSRF)
    secure: process.env.NODE_ENV === "production",   // HTTPS only when deployed
    maxAge: WEEK_MS,
  });
}

function clearLoginCookie(res) {
  res.clearCookie(COOKIE);
}

// Returns the logged-in user from the cookie, or null.
function readUser(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  try {
    const { id, name } = jwt.verify(token, JWT_SECRET);
    return { id, name };
  } catch {
    return null; // expired or tampered with
  }
}

// Middleware: only lets the request through if the user is logged in.
function requireLogin(req, res, next) {
  const user = readUser(req);
  if (!user) throw httpError(401, "Please log in first.");
  req.user = user;
  next();
}

module.exports = { setLoginCookie, clearLoginCookie, readUser, requireLogin };

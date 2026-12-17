// Accounts: sign up, log in, log out, and "who am I?"
//   POST /api/auth/signup   { name, email, password }
//   POST /api/auth/login    { email, password }
//   POST /api/auth/logout
//   GET  /api/auth/me

const express = require("express");
const bcrypt = require("bcryptjs");
const { rateLimit } = require("express-rate-limit");
const User = require("./UserModel");
const { setLoginCookie, clearLoginCookie, readUser } = require("./loginMiddleware");
const { httpError, requireDatabase } = require("../errors");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // something@something.something
const BCRYPT_ROUNDS = 10;                           // more rounds = slower to guess, slower to check
const MIN_PASSWORD = 8;

// Slows down password guessing: at most 20 sign-up and log-in tries per
// 15 minutes from one address.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  handler: (req, res) => {
    res.status(429).json({ error: "Too many attempts. Try again in a few minutes." });
  },
});

// Turns a value from the request into trimmed text ("" when it is missing).
function readText(value) {
  return String(value || "").trim();
}

// The user details that are safe to send to the browser (never the password hash).
function publicUser(user) {
  return { id: user._id.toString(), name: user.name };
}

// Checks the sign-up form before touching the database.
function checkSignupInput(name, email, password) {
  if (name.length < 2 || name.length > 40) {
    throw httpError(400, "Name must be 2 to 40 characters.");
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw httpError(400, "Enter a valid email address.");
  }
  if (password.length < MIN_PASSWORD) {
    throw httpError(400, "Password must be at least 8 characters.");
  }
}

const router = express.Router();

router.post("/signup", loginLimiter, requireDatabase, async (req, res) => {
  const body = req.body || {};
  const name = readText(body.name);
  const email = readText(body.email).toLowerCase();
  const password = String(body.password || ""); // not trimmed: spaces can be part of a password
  checkSignupInput(name, email, password);
  if (await User.findOne({ email })) {
    throw httpError(409, "That email is already registered.");
  }

  // Only the bcrypt hash is saved, never the password itself.
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash });

  setLoginCookie(res, user); // signed up = logged in
  res.status(201).json({ user: publicUser(user) });
});

router.post("/login", loginLimiter, requireDatabase, async (req, res) => {
  const body = req.body || {};
  const email = readText(body.email).toLowerCase();
  const password = String(body.password || "");
  if (!email || !password) throw httpError(400, "Enter your email and password.");

  const user = await User.findOne({ email });
  let passwordMatches = false;
  if (user) passwordMatches = await bcrypt.compare(password, user.passwordHash);
  // The same message either way, so nobody can find out which emails are registered.
  if (!passwordMatches) throw httpError(401, "Wrong email or password.");

  setLoginCookie(res, user);
  res.json({ user: publicUser(user) });
});

// Logging out just deletes the cookie.
router.post("/logout", (req, res) => {
  clearLoginCookie(res);
  res.json({ ok: true });
});

// The page asks this when it loads, to know who is logged in.
router.get("/me", (req, res) => {
  res.json({ user: readUser(req) }); // null when logged out
});

module.exports = router;

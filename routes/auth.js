// Accounts: sign up, log in, log out, and "who am I?"
//   POST /api/auth/signup   { name, email, password }
//   POST /api/auth/login    { email, password }
//   POST /api/auth/logout
//   GET  /api/auth/me
const express = require("express");
const bcrypt = require("bcryptjs");
const { rateLimit } = require("express-rate-limit");
const User = require("../models/User");
const { setLoginCookie, clearLoginCookie, readUser } = require("../middleware/auth");
const { httpError, needDB } = require("../middleware/errors");

const router = express.Router();

// Slows down password guessing: at most 20 sign-up/log-in tries per 15 minutes per address.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  handler: (req, res) => res.status(429).json({ error: "Too many attempts. Try again in a few minutes." }),
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (u) => ({ id: u._id.toString(), name: u.name });

// ---- sign up ----
router.post("/signup", limiter, needDB, async (req, res) => {
  const { name: n, email: e, password: pw } = req.body || {};
  const name = String(n || "").trim();
  const email = String(e || "").trim().toLowerCase();
  const password = String(pw || "");

  // check the input before touching the database
  if (name.length < 2 || name.length > 40) throw httpError(400, "Name must be 2 to 40 characters.");
  if (!EMAIL.test(email)) throw httpError(400, "Enter a valid email address.");
  if (password.length < 8) throw httpError(400, "Password must be at least 8 characters.");
  if (await User.findOne({ email })) throw httpError(409, "That email is already registered.");

  // hash the password (10 rounds of bcrypt) and save the user
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash });

  setLoginCookie(res, user); // signed up = logged in
  res.status(201).json({ user: publicUser(user) });
});

// ---- log in ----
router.post("/login", limiter, needDB, async (req, res) => {
  const { email: e, password: pw } = req.body || {};
  const email = String(e || "").trim().toLowerCase();
  const password = String(pw || "");
  if (!email || !password) throw httpError(400, "Enter your email and password.");

  const user = await User.findOne({ email });
  // compare the typed password with the stored hash
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  // same message either way, so nobody can find out which emails are registered
  if (!ok) throw httpError(401, "Wrong email or password.");

  setLoginCookie(res, user);
  res.json({ user: publicUser(user) });
});

// ---- log out: delete the cookie ----
router.post("/logout", (req, res) => {
  clearLoginCookie(res);
  res.json({ ok: true });
});

// ---- who is logged in? (the page asks this when it loads) ----
router.get("/me", (req, res) => {
  res.json({ user: readUser(req) }); // null when logged out
});

module.exports = router;

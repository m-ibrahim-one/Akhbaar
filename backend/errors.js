// Error handling for the API.
// Routes "throw" an error with a status code (httpError), and Express passes
// it to errorHandler, which replies with { error: "..." }. Express 5 catches
// errors from async routes on its own, so the routes don't need try/catch.

const { isDatabaseReady } = require("./database");

const DUPLICATE_KEY = 11000; // MongoDB's code for "this unique value already exists"

// Makes an error that carries an HTTP status code, e.g. httpError(404, "Post not found.")
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Middleware for the Community routes: they need the database, so answer
// 503 straight away if it is down.
function requireDatabase(req, res, next) {
  if (!isDatabaseReady()) {
    throw httpError(503, "Community is offline right now (database not connected).");
  }
  next();
}

// Any /api address that doesn't exist
function notFound(req, res) {
  res.status(404).json({ error: "Not found." });
}

// Turns errors made by Express and Mongoose into a status code and a message
// a reader can understand.
function describeError(err) {
  if (err.type === "entity.parse.failed") {
    return { status: 400, message: "The request body isn't valid JSON." };
  }
  if (err.name === "ValidationError") {
    const firstProblem = Object.values(err.errors)[0];
    return { status: 400, message: firstProblem.message };
  }
  if (err.code === DUPLICATE_KEY) {
    return { status: 409, message: "That email is already registered." };
  }
  return { status: err.status || 500, message: err.message };
}

// The last middleware: every error ends up here.
// Express knows this is the error handler because it takes 4 arguments, so
// "next" must stay even though it isn't used.
function errorHandler(err, req, res, next) {
  const { status, message } = describeError(err);
  if (status === 500) {
    console.error("[error]", err); // the details go to the server log, not to the user
    res.status(500).json({ error: "Something went wrong on the server." });
    return;
  }
  res.status(status).json({ error: message });
}

module.exports = { httpError, requireDatabase, notFound, errorHandler };

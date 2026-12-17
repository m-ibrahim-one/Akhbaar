// Error handling for the API.
// Routes "throw" an error with a status code (httpError), and Express sends it
// here. Express 5 also catches errors from async routes on its own, so the
// routes don't need try/catch everywhere.
const { dbReady } = require("./database");

// Make an error that carries an HTTP status code, e.g. httpError(404, "Post not found.")
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Community routes need the database: answer 503 straight away if it's down.
function needDB(req, res, next) {
  if (!dbReady()) throw httpError(503, "Community is offline right now (database not connected).");
  next();
}

// Any /api address that doesn't exist
function notFound(req, res) {
  res.status(404).json({ error: "Not found." });
}

// The last middleware: turns every error into a JSON reply like { error: "..." }
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  if (err.type === "entity.parse.failed") { status = 400; message = "The request body isn't valid JSON."; }
  if (err.name === "ValidationError") { status = 400; message = Object.values(err.errors)[0].message; }
  if (err.code === 11000) { status = 409; message = "That email is already registered."; } // duplicate unique field
  if (status === 500) {
    console.error("[error]", err);  // the details go to the server log...
    message = "Something went wrong on the server."; // ...not to the user
  }
  res.status(status).json({ error: message });
}

module.exports = { httpError, needDB, notFound, errorHandler };

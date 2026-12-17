// Connects to MongoDB, where the Community accounts and posts are stored.
// The address comes from MONGO_URI in .env. By default it uses a MongoDB
// server running on this computer.

const mongoose = require("mongoose");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/akhbaar";
const WAIT_MS = 5000; // give up connecting after 5 seconds
const CONNECTED = 1;  // mongoose's number for "connected"

async function connectDatabase() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: WAIT_MS });
    console.log("[db] connected to MongoDB");
  } catch (err) {
    // The news still works without a database; only Community is offline.
    console.warn(`[db] could not connect to MongoDB: ${err.message}`);
    console.warn("[db] Community posts are offline. Is MongoDB running? (see README)");
  }
}

// true when the database is connected and ready
function isDatabaseReady() {
  return mongoose.connection.readyState === CONNECTED;
}

module.exports = { connectDatabase, isDatabaseReady };

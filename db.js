// Connects to MongoDB. The address comes from MONGO_URI in .env;
// by default it uses a MongoDB server running on this computer.
const mongoose = require("mongoose");

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/akhbaar";

async function connectDB() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
    console.log("[db] connected to MongoDB");
  } catch (err) {
    // The news part still works without a database; only Community is offline.
    console.warn(`[db] could not connect to MongoDB: ${err.message}`);
    console.warn("[db] Community posts are offline. Is MongoDB running? (see README)");
  }
}

// true when the database is connected and ready
const dbReady = () => mongoose.connection.readyState === 1;

module.exports = { connectDB, dbReady };

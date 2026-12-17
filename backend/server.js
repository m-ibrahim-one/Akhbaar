// Starts Akhbaar: serves the website from ../frontend, connects the news and
// Community routes, connects to MongoDB and starts reading the RSS feeds.

require("./loadEnv"); // must come first: puts the settings from .env into process.env
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const { connectDatabase } = require("./database");
const { notFound, errorHandler } = require("./errors");
const { startRefreshing } = require("./news/newsStore");
const newsRoutes = require("./news/newsRoutes");
const imageProxy = require("./news/imageProxy");
const authRoutes = require("./community/authRoutes");
const postRoutes = require("./community/postRoutes");

const PORT = process.env.PORT || 3000;
const app = express();

// The website's files (HTML, CSS, JavaScript) are in the frontend folder next to backend/.
app.use(express.static(path.join(__dirname, "..", "frontend")));
app.use(express.json({ limit: "20kb" })); // reads JSON request bodies (sign up, posts)
app.use(cookieParser());                  // reads the login cookie

// News (public)
app.use("/api", newsRoutes);
app.use("/img", imageProxy);

// Community: accounts and posts (MongoDB)
app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);

// Errors: these two must come after all the routes
app.use("/api", notFound); // unknown /api address -> 404 JSON
app.use(errorHandler);     // any error -> { error: "..." } with the right status

app.listen(PORT, () => {
  console.log(`Akhbaar running on http://localhost:${PORT}`);
  connectDatabase(); // the news doesn't wait for the database
  startRefreshing(); // reads all feeds now, then every 25 minutes
});

// Community posts: full CRUD.
//   GET    /api/posts        everyone's posts, newest first   (public)
//   GET    /api/posts/mine   only my posts                    (login needed)
//   GET    /api/posts/:id    one post                         (public)
//   POST   /api/posts        create a post                    (login needed)
//   PUT    /api/posts/:id    edit my post                     (login needed, author only)
//   DELETE /api/posts/:id    delete my post                   (login needed, author only)
// Reading is public, writing is protected.
const express = require("express");
const mongoose = require("mongoose");
const Post = require("../models/Post");
const { requireLogin, readUser } = require("../middleware/auth");
const { httpError, needDB } = require("../middleware/errors");

const router = express.Router();
router.use(needDB); // every posts route needs the database

// ---- input checks (used by create and edit) ----
const isLink = (u) => /^https?:\/\/\S+$/i.test(u);
function readPostInput(body = {}) {
  const post = {
    title: String(body.title || "").trim(),
    body: String(body.body || "").trim(),
    imageUrl: String(body.imageUrl || "").trim(),
    sourceUrl: String(body.sourceUrl || "").trim(),
  };
  if (post.title.length < 5 || post.title.length > 150) throw httpError(400, "Title must be 5 to 150 characters.");
  if (post.body.length < 20 || post.body.length > 5000) throw httpError(400, "Post text must be 20 to 5000 characters.");
  if (post.imageUrl && !isLink(post.imageUrl)) throw httpError(400, "Image link must start with http:// or https://");
  if (post.sourceUrl && !isLink(post.sourceUrl)) throw httpError(400, "Source link must start with http:// or https://");
  return post;
}

// The shape sent to the browser. "mine" tells the page whether to show Edit/Delete.
function show(post, user) {
  const authorId = post.author?._id?.toString() || post.author?.toString();
  return {
    id: post._id.toString(),
    title: post.title,
    body: post.body,
    imageUrl: post.imageUrl,
    sourceUrl: post.sourceUrl,
    author: { id: authorId, name: post.author?.name || "Unknown" },
    createdAt: post.createdAt,
    editedAt: post.editedAt,
    mine: Boolean(user && user.id === authorId),
  };
}

// Finds a post by id, or answers 404.
async function findPost(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(404, "Post not found.");
  const post = await Post.findById(id).populate("author", "name");
  if (!post) throw httpError(404, "Post not found.");
  return post;
}

// Only the author may change a post: compare the post's author with the logged-in user.
function mustBeAuthor(post, user) {
  if (post.author._id.toString() !== user.id) throw httpError(403, "You can only change your own posts.");
}

// ---- READ: all posts (public) ----
router.get("/", async (req, res) => {
  const posts = await Post.find().sort({ createdAt: -1 }).limit(100).populate("author", "name");
  const user = readUser(req);
  res.json({ posts: posts.map((p) => show(p, user)) });
});

// ---- READ: my posts ----
// (defined before "/:id", otherwise Express would treat "mine" as an id)
router.get("/mine", requireLogin, async (req, res) => {
  const posts = await Post.find({ author: req.user.id }).sort({ createdAt: -1 }).populate("author", "name");
  res.json({ posts: posts.map((p) => show(p, req.user)) });
});

// ---- READ: one post (public) ----
router.get("/:id", async (req, res) => {
  const post = await findPost(req.params.id);
  res.json({ post: show(post, readUser(req)) });
});

// ---- CREATE ----
router.post("/", requireLogin, async (req, res) => {
  const input = readPostInput(req.body);
  const post = await Post.create({ ...input, author: req.user.id });
  await post.populate("author", "name");
  res.status(201).json({ post: show(post, req.user) });
});

// ---- UPDATE ----
router.put("/:id", requireLogin, async (req, res) => {
  const post = await findPost(req.params.id);
  mustBeAuthor(post, req.user);
  Object.assign(post, readPostInput(req.body));
  post.editedAt = new Date(); // the page shows "Updated" for edited posts
  await post.save();
  res.json({ post: show(post, req.user) });
});

// ---- DELETE ----
router.delete("/:id", requireLogin, async (req, res) => {
  const post = await findPost(req.params.id);
  mustBeAuthor(post, req.user);
  await post.deleteOne();
  res.json({ ok: true });
});

module.exports = router;

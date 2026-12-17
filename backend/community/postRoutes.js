// Community posts: create, read, update and delete.
//   GET    /api/posts        everyone's posts, newest first   (public)
//   GET    /api/posts/mine   only my posts                    (login needed)
//   GET    /api/posts/:id    one post                         (public)
//   POST   /api/posts        create a post                    (login needed)
//   PUT    /api/posts/:id    edit my post                     (login needed, author only)
//   DELETE /api/posts/:id    delete my post                   (login needed, author only)
// Reading is public, writing is protected.

const express = require("express");
const mongoose = require("mongoose");
const Post = require("./PostModel");
const { requireLogin, readUser } = require("./loginMiddleware");
const { httpError, requireDatabase } = require("../errors");

const MAX_POSTS = 100;                // how many posts the main list shows
const NEWEST_FIRST = { createdAt: -1 };
const LINK_PATTERN = /^https?:\/\/\S+$/i;

function isLengthBetween(text, min, max) {
  return text.length >= min && text.length <= max;
}

// Reads and checks the post form (used by create and edit).
function readPostInput(body = {}) {
  const post = {
    title: String(body.title || "").trim(),
    body: String(body.body || "").trim(),
    imageUrl: String(body.imageUrl || "").trim(),
    sourceUrl: String(body.sourceUrl || "").trim(),
  };
  if (!isLengthBetween(post.title, 5, 150)) {
    throw httpError(400, "Title must be 5 to 150 characters.");
  }
  if (!isLengthBetween(post.body, 20, 5000)) {
    throw httpError(400, "Post text must be 20 to 5000 characters.");
  }
  if (post.imageUrl && !LINK_PATTERN.test(post.imageUrl)) {
    throw httpError(400, "Image link must start with http:// or https://");
  }
  if (post.sourceUrl && !LINK_PATTERN.test(post.sourceUrl)) {
    throw httpError(400, "Source link must start with http:// or https://");
  }
  return post;
}

// The author's id and name. populate() leaves null if the account no longer exists.
function authorOf(post) {
  if (!post.author) return { id: null, name: "Unknown" };
  return { id: post.author._id.toString(), name: post.author.name };
}

// The shape sent to the browser. "mine" tells the page whether to show Edit and Delete.
function toPublicPost(post, user) {
  const author = authorOf(post);
  return {
    id: post._id.toString(),
    title: post.title,
    body: post.body,
    imageUrl: post.imageUrl,
    sourceUrl: post.sourceUrl,
    author,
    createdAt: post.createdAt,
    editedAt: post.editedAt,
    mine: Boolean(user && user.id === author.id),
  };
}

// Finds a post by id, or answers 404.
async function findPost(id) {
  if (!mongoose.isValidObjectId(id)) throw httpError(404, "Post not found.");
  const post = await Post.findById(id).populate("author", "name"); // swap the author id for their name
  if (!post) throw httpError(404, "Post not found.");
  return post;
}

// Only the author may change a post: compare the post's author with the logged-in user.
function mustBeAuthor(post, user) {
  if (authorOf(post).id !== user.id) {
    throw httpError(403, "You can only change your own posts.");
  }
}

const router = express.Router();
router.use(requireDatabase); // every posts route needs the database

// READ: all posts (public)
router.get("/", async (req, res) => {
  const posts = await Post.find()
    .sort(NEWEST_FIRST)
    .limit(MAX_POSTS)
    .populate("author", "name");
  const user = readUser(req);
  res.json({ posts: posts.map((post) => toPublicPost(post, user)) });
});

// READ: my posts
// (defined before "/:id", otherwise Express would treat "mine" as an id)
router.get("/mine", requireLogin, async (req, res) => {
  const posts = await Post.find({ author: req.user.id })
    .sort(NEWEST_FIRST)
    .populate("author", "name");
  res.json({ posts: posts.map((post) => toPublicPost(post, req.user)) });
});

// READ: one post (public)
router.get("/:id", async (req, res) => {
  const post = await findPost(req.params.id);
  res.json({ post: toPublicPost(post, readUser(req)) });
});

// CREATE
router.post("/", requireLogin, async (req, res) => {
  const input = readPostInput(req.body);
  const post = await Post.create({ ...input, author: req.user.id });
  await post.populate("author", "name");
  res.status(201).json({ post: toPublicPost(post, req.user) });
});

// UPDATE
router.put("/:id", requireLogin, async (req, res) => {
  const post = await findPost(req.params.id);
  mustBeAuthor(post, req.user);
  Object.assign(post, readPostInput(req.body));
  post.editedAt = new Date(); // the page shows "Updated" for edited posts
  await post.save();
  res.json({ post: toPublicPost(post, req.user) });
});

// DELETE
router.delete("/:id", requireLogin, async (req, res) => {
  const post = await findPost(req.params.id);
  mustBeAuthor(post, req.user);
  await post.deleteOne();
  res.json({ ok: true });
});

module.exports = router;

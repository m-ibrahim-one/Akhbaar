// A Community post. "author" links to the User who wrote it.
const mongoose = require("mongoose");

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    imageUrl: { type: String, default: "" },  // optional picture (a link)
    sourceUrl: { type: String, default: "" }, // optional link to where the information came from
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    editedAt: { type: Date, default: null },  // set when the author edits the post
  },
  { timestamps: true } // adds createdAt and updatedAt automatically
);

module.exports = mongoose.model("Post", postSchema);

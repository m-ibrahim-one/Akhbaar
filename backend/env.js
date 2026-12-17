// Tiny .env loader (no extra package needed). Reads lines like KEY=value from
// the .env file next to this one and puts them in process.env, unless the
// variable is already set by the system.
const fs = require("fs");
const path = require("path");

try {
  const text = fs.readFileSync(path.join(__dirname, ".env"), "utf8");
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (!m || line.trim().startsWith("#")) continue;
    const value = m[2].replace(/^["']|["']$/g, "");
    if (value && !(m[1] in process.env)) process.env[m[1]] = value;
  }
} catch { /* no .env file: that's fine */ }

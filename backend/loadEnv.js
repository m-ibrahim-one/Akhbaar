// Reads the settings in the .env file (lines like KEY=value) and puts them in
// process.env, where the rest of the code can read them.
// It is written by hand, so the project doesn't need an extra package for it.

const fs = require("fs");
const path = require("path");

const ENV_FILE = path.join(__dirname, ".env");
const SETTING_LINE = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i; // KEY=value, spaces allowed

// Saves one line of the file as a setting, if it is one.
function loadLine(line) {
  if (line.trim().startsWith("#")) return; // a comment
  const match = line.match(SETTING_LINE);
  if (!match) return;
  const name = match[1];
  const value = match[2].replace(/^["']|["']$/g, ""); // remove quotes around the value
  if (!value) return;              // an empty setting means "use the default"
  if (name in process.env) return; // a setting made by the system wins over .env
  process.env[name] = value;
}

function loadEnvFile() {
  let text;
  try {
    text = fs.readFileSync(ENV_FILE, "utf8");
  } catch {
    return; // no .env file: that's fine, the defaults are used
  }
  for (const line of text.split(/\r?\n/)) loadLine(line);
}

loadEnvFile();

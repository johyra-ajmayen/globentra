// Builds the website for the end-to-end tests: the normal production build, pointed at the
// test backend (http://localhost:5055/api). Works the same on Windows, macOS and Linux.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontend = path.join(path.dirname(fileURLToPath(import.meta.url)), "../frontend");
const result = spawnSync("npm", ["run", "build"], {
  cwd: frontend,
  stdio: "inherit",
  shell: true,
  env: { ...process.env, VITE_API_URL: "http://localhost:5055/api" },
});
process.exit(result.status ?? 1);

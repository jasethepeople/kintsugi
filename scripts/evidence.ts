import path from "node:path";
import { setProfile } from "./profile";

const root = path.resolve(import.meta.dir, "..");
const task = process.argv[2];
if (task !== "mutate" && task !== "hidden" && task !== "positive") throw new Error("usage: bun scripts/evidence.ts mutate|hidden|positive");
const script = task === "mutate" ? "scripts/mutate.ts" : task === "hidden" ? "scripts/hidden.ts" : "scripts/positive.ts";
let code = 1;
try {
  await setProfile("fixed");
  const result = Bun.spawnSync(["bun", script], { cwd: root, stdout: "inherit", stderr: "inherit" });
  code = result.exitCode ?? 1;
  if (code !== 0) throw new Error(`${script} exited ${code}`);
} finally {
  await setProfile("broken");
}

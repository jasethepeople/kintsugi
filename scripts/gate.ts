import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { setProfile } from "./profile";

const root = path.resolve(import.meta.dir, "..");
function run(files: string[]) {
  const result = Bun.spawnSync(["bun", "test", ...files], { cwd: root, stdout: "pipe", stderr: "pipe" });
  const stdout = new TextDecoder().decode(result.stdout);
  const stderr = new TextDecoder().decode(result.stderr);
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  const pass = Number(/\n\s*(\d+) pass\b/.exec(`${stdout}\n${stderr}`)?.[1] ?? 0);
  return { exitCode: result.exitCode ?? 1, pass };
}
let broken = { exitCode: 1, pass: 0 };
let fixed = { exitCode: 1, pass: 0 };
try {
  await setProfile("broken");
  console.log("GATE 1/2: broken profile exploit suite");
  broken = run(["tests/core.test.ts"]);
  if (broken.exitCode !== 0 || broken.pass !== 15) throw new Error(`broken-profile suite expected 15 pass; got ${broken.pass} (exit ${broken.exitCode})`);
  await setProfile("fixed");
  console.log("GATE 2/2: fixed profile full verification suite");
  fixed = run(["tests/core.test.ts", "tests/assurance.test.ts", "tests/trust.test.ts", "tests/fix-verification.test.ts"]);
  if (fixed.exitCode !== 0 || fixed.pass < 32) throw new Error(`fixed-profile suite expected at least 32 pass; got ${fixed.pass} (exit ${fixed.exitCode})`);
} finally {
  await mkdir(path.join(root, "reports"), { recursive: true });
  await writeFile(path.join(root, "reports/gate.json"), `${JSON.stringify({ generatedAt: new Date().toISOString(), brokenExit: broken.exitCode, brokenPass: broken.pass, fixedExit: fixed.exitCode, fixedPass: fixed.pass }, null, 2)}\n`);
  await setProfile("broken");
}
console.log(`FULL GATE: PASS (broken=${broken.pass}, fixed=${fixed.pass}); working tree restored to broken profile.`);

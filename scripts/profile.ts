import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
type Change = { file: string; before: string; after: string };
type Patch = { id: string; flag: string; value: boolean; changes: Change[] };

async function replaceExactly(file: string, from: string, to: string): Promise<void> {
  const absolute = path.resolve(root, file);
  if (!absolute.startsWith(`${root}${path.sep}`)) throw new Error(`patch path escapes project: ${file}`);
  if (from === to || from.includes(to) || to.includes(from)) throw new Error(`overlapping patch anchors in ${file}`);
  const original = await readFile(absolute, "utf8");
  const count = (text: string) => original.split(text).length - 1;
  const fromCount = count(from);
  const toCount = count(to);
  if (fromCount === 0 && toCount === 1) return;
  if (fromCount !== 1 || toCount !== 0) throw new Error(`patch anchor is absent or ambiguous in ${file}: ${fromCount} source, ${toCount} destination matches`);
  const first = original.indexOf(from);
  await writeFile(absolute, original.slice(0, first) + to + original.slice(first + from.length));
}

export async function setProfile(profile: "broken" | "fixed"): Promise<void> {
  const statePath = path.join(root, "src/state.json");
  const state = JSON.parse(await readFile(statePath, "utf8")) as Record<string, boolean>;
  const patches: Patch[] = [];
  for (let index = 1; index <= 15; index++) {
    const name = `${String(index).padStart(2, "0")}.json`;
    const patch = JSON.parse(await readFile(path.join(root, "PATCHES", name), "utf8")) as Patch;
    if (patch.id !== `K${String(index).padStart(2, "0")}` || !(patch.flag in state)) throw new Error(`invalid patch ${name}`);
    if (patch.changes.some(change => change.before === change.after || change.before.includes(change.after) || change.after.includes(change.before))) throw new Error(`overlapping anchors in ${name}`);
    patches.push(patch);
  }
  for (const patch of profile === "fixed" ? patches : [...patches].reverse()) {
    for (const change of profile === "fixed" ? patch.changes : [...patch.changes].reverse()) {
      await replaceExactly(change.file, profile === "fixed" ? change.before : change.after, profile === "fixed" ? change.after : change.before);
    }
    state[patch.flag] = profile === "fixed" ? patch.value : true;
  }
  await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);
  console.log(`KINTSUGI profile: ${profile}`);
}

if (import.meta.main) {
  const profile = process.argv[2];
  if (profile !== "broken" && profile !== "fixed") throw new Error("usage: bun scripts/profile.ts broken|fixed");
  await setProfile(profile);
}

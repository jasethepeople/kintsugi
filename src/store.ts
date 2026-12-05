import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ContentStore } from "./relay";

export class FileContentStore implements ContentStore {
  constructor(private readonly directory: string) {
    mkdirSync(directory, { recursive: true });
  }
  set(id: string, serializedMessage: string): void {
    if (!/^[0-9a-f]{64}$/.test(id)) throw new TypeError("content ID must be a SHA-256 hex digest");
    const target = path.join(this.directory, id);
    const temporary = path.join(this.directory, `.${id}.${process.pid}.${Math.random().toString(16).slice(2)}.tmp`);
    writeFileSync(temporary, serializedMessage, { encoding: "utf8", mode: 0o600 });
    renameSync(temporary, target);
  }
  get(id: string): string | undefined {
    if (!/^[0-9a-f]{64}$/.test(id)) return undefined;
    try { return readFileSync(path.join(this.directory, id), "utf8"); } catch { return undefined; }
  }
}

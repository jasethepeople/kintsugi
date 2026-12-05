import { defects } from "./flags";
import { messageId } from "./hash";
import type { Message } from "./types";

export interface ContentStore {
  set(id: string, serializedMessage: string): unknown;
  get(id: string): string | undefined;
}

export class ContentRelay {
  private readonly recent = new Set<string>();
  constructor(private readonly persistentStore: ContentStore = new Map()) {}
  put(message: Message): string {
    const id = messageId(message);
    this.persistentStore.set(id, JSON.stringify(message));
    if (defects.k07) this.recent.add(id);
    return id;
  }
  get(id: string): Message | null {
    if (defects.k07 && !this.recent.has(id)) return null;
    const bytes = this.persistentStore.get(id);
    if (bytes === undefined) return null;
    try { return JSON.parse(bytes) as Message; } catch { return null; }
  }
  store(): ContentStore { return this.persistentStore; }
}

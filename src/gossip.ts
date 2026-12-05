import { messageId } from "./hash";
import type { Message } from "./types";

export type ForkReport = { publisher: string; sequence: number; first: string; second: string };

export class GossipView {
  private readonly seen = new Map<string, string>();
  observe(message: Message): ForkReport | null {
    const id = messageId(message);
    const key = `${message.publisher}:${message.sequence}`;
    const previous = this.seen.get(key);
    this.seen.set(key, id);
    if (previous && previous !== id) return { publisher: message.publisher, sequence: message.sequence, first: previous, second: id };
    return null;
  }
}

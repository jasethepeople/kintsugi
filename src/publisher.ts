import { createPoint } from "./protocol";
import { messageId } from "./hash";
import type { KeyPair } from "./crypto";
import type { Message } from "./types";

export class Publisher {
  private readonly history: Message[] = [];
  constructor(private readonly keys: KeyPair, private readonly publisherName = "sensor-east") {}
  publish(payload: unknown, timestamp: number): Message {
    const previous = this.history[this.history.length - 1];
    const message = createPoint(this.keys, this.history.length, timestamp, previous ? messageId(previous) : null, payload, this.publisherName);
    this.history.push(message);
    return structuredClone(message);
  }
  publicKey(): string { return this.keys.publicKey; }
  localHistory(): Message[] { return structuredClone(this.history); }
}

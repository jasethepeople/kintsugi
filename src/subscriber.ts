import { messageId } from "./hash";
import { verifyChain } from "./protocol";
import type { Message, Policy, VerifyResult } from "./types";

export class Subscriber {
  private readonly accepted = new Map<string, Message>();
  constructor(private readonly pinnedPublisher: string, private readonly policy: Policy) {}
  verify(chain: Message[], nowMs: number): VerifyResult {
    const result = verifyChain(chain, this.pinnedPublisher, nowMs, this.policy);
    if (result.ok) for (const message of chain) this.accepted.set(messageId(message), structuredClone(message));
    return result;
  }
  checkpoint(): Message[] { return Array.from(this.accepted.values(), message => structuredClone(message)); }
}

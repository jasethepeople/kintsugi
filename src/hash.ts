import { createHash } from "node:crypto";
import { canonicalize } from "./canonical";
import type { Message } from "./types";

export function sha256(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}

export function messageId(message: Message): string {
  return sha256(Buffer.concat([Buffer.from("KINTSUGI/id/v1\0", "utf8"), Buffer.from(canonicalize(message), "utf8")]));
}

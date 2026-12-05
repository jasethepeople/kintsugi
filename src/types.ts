export type Algorithm = "Ed25519" | "RS256" | "none";
export type Payload = null | boolean | number | string | Payload[] | { [key: string]: Payload };
export type Message = {
  version: 1;
  publisher: string;
  publisherName: string;
  sequence: number;
  timestamp: number;
  prevHash?: string | null;
  payload: Payload;
  alg: Algorithm;
  signature?: string;
};
export type Policy = { maxAgeMs: number; futureSkewMs: number; maxChainLength: number };
export type VerifyCode = "SCHEMA" | "KEY" | "ALGORITHM" | "SIGNATURE" | "SEQUENCE" | "PREVIOUS_HASH" | "STALE" | "FUTURE" | "LIMIT";
export type VerifyResult = { ok: true; ids: string[] } | { ok: false; code: VerifyCode; at: number; detail: string };

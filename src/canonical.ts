import { defects } from "./flags";
import type { Payload } from "./types";

function codePointCompare(a: string, b: string): number {
  const left = Array.from(a, character => character.codePointAt(0)!);
  const right = Array.from(b, character => character.codePointAt(0)!);
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return left.length - right.length;
}

export function canonicalize(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string") return defects.k04 ? value : JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("non-finite numbers are not JSON values");
    return Object.is(value, -0) ? "-0" : JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(",")}]`;
  if (typeof value === "object" && value) {
    const object = value as Record<string, unknown>;
    const keys = Object.keys(object).sort(codePointCompare);
    return `{${keys.map(key => `${JSON.stringify(key)}:${canonicalize(object[key])}`).join(",")}}`;
  }
  throw new TypeError("value is not a JSON value");
}

export function parseJsonStrict(input: string): unknown {
  if (Buffer.byteLength(input, "utf8") > 1_048_576) throw new SyntaxError("JSON input exceeds 1 MiB");
  let position = 0;
  const fail = (): never => { throw new SyntaxError(`invalid JSON near byte ${position}`); };
  const whitespace = () => { while (/\s/.test(input[position] ?? "")) position++; };
  const string = (): string => {
    if (input[position] !== '"') return fail();
    const start = position++;
    while (position < input.length) {
      const character = input[position++];
      if (character === '"') {
        try { return JSON.parse(input.slice(start, position)) as string; } catch { return fail(); }
      }
      if (character === "\\") {
        if (position >= input.length) return fail();
        const escaped = input[position++];
        if (escaped === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(input.slice(position, position + 4))) return fail();
          position += 4;
        } else if (!'"\\/bfnrt'.includes(escaped)) return fail();
      } else if (character.charCodeAt(0) < 0x20) return fail();
    }
    return fail();
  };
  const value = (depth: number): void => {
    if (depth > 32) throw new SyntaxError("JSON nesting exceeds 32 levels");
    whitespace();
    const character = input[position];
    if (character === '"') { string(); return; }
    if (character === "{") {
      position++;
      whitespace();
      const keys = new Set<string>();
      if (input[position] === "}") { position++; return; }
      while (true) {
        whitespace();
        const key = string();
        if (keys.has(key)) throw new SyntaxError(`duplicate object key: ${key}`);
        keys.add(key);
        whitespace();
        if (input[position++] !== ":") return fail();
        value(depth + 1);
        whitespace();
        const separator = input[position++];
        if (separator === "}") return;
        if (separator !== ",") return fail();
      }
    }
    if (character === "[") {
      position++;
      whitespace();
      if (input[position] === "]") { position++; return; }
      while (true) {
        value(depth + 1);
        whitespace();
        const separator = input[position++];
        if (separator === "]") return;
        if (separator !== ",") return fail();
      }
    }
    const rest = input.slice(position);
    const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(rest);
    if (number) { position += number[0].length; return; }
    for (const literal of ["true", "false", "null"]) if (rest.startsWith(literal)) { position += literal.length; return; }
    return fail();
  };
  value(0);
  whitespace();
  if (position !== input.length) return fail();
  return JSON.parse(input);
}

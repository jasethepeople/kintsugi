export type ClaimFinding = { claim: string; matched: string };
const patterns: [string, RegExp][] = [
  ["feed-immutability", /\b(?:the\s+)?feed\b[^.\n]{0,60}\bimmutable\b/i],
  ["whole-system-statelessness", /\bno\s+party\s+holds\s+state\b/i],
  ["trustlessness", /\bno\s+party\s+is\s+trusted\b|\btrustless(?:ness)?\b/i],
  ["bounded-gossip-partition", /\bgossip(?:\s+network)?\b[^.\n]{0,80}\bcannot\s+partition\s+for\s+more\s+than\b/i],
  ["universal-test-proof", /\btests?\s+(?:prove|proves)\s+(?:that\s+)?(?:all|every|no\s+other)\b/i],
];

export function auditClaims(text: string): ClaimFinding[] {
  const findings: ClaimFinding[] = [];
  for (const [claim, pattern] of patterns) {
    const match = pattern.exec(text);
    if (match) findings.push({ claim, matched: match[0] });
  }
  return findings;
}

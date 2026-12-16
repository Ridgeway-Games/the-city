import type { TimeOfDay } from "./types";

export type Flags = Record<string, boolean>;

/** Everything a requirement token can ask about. GameState satisfies it. */
export interface RequirementState {
  flags: Flags;
  time: TimeOfDay;
  fragments: readonly string[];
  inventory: readonly string[];
  dreamsRead: readonly string[];
}

export function getFlag(flags: Flags, name: string): boolean {
  return flags[name] === true;
}

export function setFlag(flags: Flags, name: string, value = true): void {
  flags[name] = value;
}

function asState(source: Flags | RequirementState): RequirementState {
  if (typeof (source as RequirementState).flags === "object") return source as RequirementState;
  return { flags: source as Flags, time: "day", fragments: [], inventory: [], dreamsRead: [] };
}

function meetsToken(s: RequirementState, token: string): boolean {
  if (token.startsWith("!")) return !meetsToken(s, token.slice(1));
  const count = /^n>=(\d+):(.*)$/.exec(token);
  if (count) return (count[2] ?? "").split("|").filter((f) => getFlag(s.flags, f)).length >= Number(count[1]);
  const split = token.indexOf(":");
  if (split > 0) {
    const kind = token.slice(0, split);
    const id = token.slice(split + 1);
    if (kind === "time") return s.time === id;
    if (kind === "has") return s.fragments.includes(id);
    if (kind === "item") return s.inventory.includes(id);
    if (kind === "dreamed") return s.dreamsRead.includes(id);
  }
  return getFlag(s.flags, token);
}

/**
 * True when every requirement holds. Tokens: "flag", "time:day|dusk|night", "has:<fragmentId>",
 * "item:<itemId>", "dreamed:<dreamId>" and "n>=3:a|b|c" (at least n of the listed flags).
 * Prefix any token with "!" to negate it.
 */
export function meetsRequirements(source: Flags | RequirementState, requires: string[] = []): boolean {
  const s = asState(source);
  return requires.every((r) => meetsToken(s, r));
}

export type Flags = Record<string, boolean>;

export function getFlag(flags: Flags, name: string): boolean {
  return flags[name] === true;
}

export function setFlag(flags: Flags, name: string, value = true): void {
  flags[name] = value;
}

/** True when every requirement holds. "!name" means the flag must be unset. */
export function meetsRequirements(flags: Flags, requires: string[] = []): boolean {
  return requires.every((r) => (r.startsWith("!") ? !getFlag(flags, r.slice(1)) : getFlag(flags, r)));
}

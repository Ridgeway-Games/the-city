import { meetsRequirements, type RequirementState } from "./flags";
import { mapSchema } from "./schema";
import type { Direction, Interactable, InteractableVariant, MapDef, NpcDef, TimeOfDay } from "./types";

// Every JSON file in src/content/maps is validated and registered by its "id".
const modules = import.meta.glob<unknown>("../content/maps/*.json", {
  eager: true,
  import: "default",
});

const maps: Record<string, MapDef> = {};
for (const raw of Object.values(modules)) {
  const m = mapSchema.parse(raw);
  maps[m.id] = m;
}

export function getMap(id: string): MapDef {
  const m = maps[id];
  if (!m) throw new Error(`Unknown map: ${id}`);
  return m;
}

export function mapIds(): string[] {
  return Object.keys(maps);
}

export function regionIds(): string[] {
  return [...new Set(Object.values(maps).flatMap((m) => (m.region ? [m.region] : [])))];
}

export interface NpcNow {
  x: number;
  y: number;
  facing: Direction;
  dialogue: string;
  hidden: boolean;
}

/** Where an NPC stands, and what it says, at this time of day. */
export function npcNow(npc: NpcDef, time: TimeOfDay): NpcNow {
  const s = npc.schedule[time];
  return {
    x: s?.x ?? npc.x,
    y: s?.y ?? npc.y,
    facing: s?.facing ?? npc.facing,
    dialogue: s?.dialogue ?? npc.dialogue,
    hidden: s?.hidden ?? false,
  };
}

/** True when a visible NPC's footprint (anchored bottom-left) covers the tile. */
export function npcCovers(npc: NpcDef, time: TimeOfDay, x: number, y: number): boolean {
  const n = npcNow(npc, time);
  if (n.hidden) return false;
  return x >= n.x && x < n.x + npc.size.w && y <= n.y && y > n.y - npc.size.h;
}

/** Interactable footprints are anchored on their top-left tile. */
export function interactableAt(map: MapDef, x: number, y: number): Interactable | undefined {
  return map.interactables.find((i) => x >= i.x && x < i.x + i.w && y >= i.y && y < i.y + i.h);
}

/** First variant whose requirements pass. */
export function pickVariant(it: Interactable, state: RequirementState): InteractableVariant | undefined {
  return it.variants.find((v) => meetsRequirements(state, v.requires));
}

const DAY: RequirementState = { flags: {}, time: "day", fragments: [], inventory: [], dreamsRead: [] };

/** Pass the game state so schedules and opened gates count; a bare time of day also works. */
export function isBlocked(map: MapDef, x: number, y: number, when: TimeOfDay | RequirementState = "day"): boolean {
  const state = typeof when === "string" ? { ...DAY, time: when } : when;
  const time = state.time;
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return true;
  if ((map.collision[y]?.[x] ?? 1) !== 0) return true;
  const thing = interactableAt(map, x, y);
  if (thing?.solid && !(thing.openWhen && meetsRequirements(state, thing.openWhen))) return true;
  return map.npcs.some((n) => npcCovers(n, time, x, y));
}

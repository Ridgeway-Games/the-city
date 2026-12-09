import type { MapDef } from "./types";

// Every JSON file in src/content/maps is registered by its "id".
const modules = import.meta.glob<MapDef>("../content/maps/*.json", {
  eager: true,
  import: "default",
});

const maps: Record<string, MapDef> = {};
for (const m of Object.values(modules)) maps[m.id] = m;

export function getMap(id: string): MapDef {
  const m = maps[id];
  if (!m) throw new Error(`Unknown map: ${id}`);
  return m;
}

export function isBlocked(map: MapDef, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return true;
  if ((map.collision[y]?.[x] ?? 1) !== 0) return true;
  return map.npcs.some((n) => n.x === x && n.y === y);
}

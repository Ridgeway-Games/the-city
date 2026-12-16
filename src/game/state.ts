import { SAVE_KEY, START_MAP_ID } from "./config";
import { getMap, isBlocked } from "./maps";
import { revealedLines } from "./journal";
import { z } from "zod";
import type { GameState, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = { musicVolume: 0.6, sfxVolume: 0.8, muted: false };

export function createInitialState(): GameState {
  const map = getMap(START_MAP_ID);
  return {
    mapId: map.id, player: { ...map.spawn }, flags: {}, discovered: [],
    time: "day", duskMs: 0, avatar: null, fragments: [], dreamsRead: [], inventory: [], revealedRegions: [], notes: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Saves only in this browser; unavailable storage never interrupts play. */
export function save(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable */
  }
}

const savedState = z.object({
  mapId: z.string(),
  player: z.object({ x: z.number().int(), y: z.number().int(), facing: z.enum(["up", "down", "left", "right"]) }),
  flags: z.record(z.string(), z.boolean()),
  discovered: z.array(z.string()).default([]),
  // Added for Chapter 1: each has a default so older saves still load.
  time: z.enum(["day", "dusk", "night"]).default("day"),
  duskMs: z.number().min(0).default(0),
  avatar: z.enum(["a", "b"]).nullable().default(null),
  fragments: z.array(z.string()).default([]),
  dreamsRead: z.array(z.string()).default([]),
  inventory: z.array(z.string()).default([]),
  revealedRegions: z.array(z.string()).default([]),
  notes: z.array(z.string()).default([]),
  settings: z
    .object({ musicVolume: z.number().min(0).max(1), sfxVolume: z.number().min(0).max(1), muted: z.boolean() })
    .default({ ...DEFAULT_SETTINGS }),
});

/** Invalid or outdated saves safely fall back to a fresh game. */
export function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = savedState.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const state = parsed.data;
    if (isBlocked(getMap(state.mapId), state.player.x, state.player.y, state)) return null;
    state.discovered = revealedLines(state.discovered).map((line) => line.id);
    return state;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* storage unavailable */
  }
}

import { SAVE_KEY, START_MAP_ID } from "./config";
import { getMap } from "./maps";
import type { GameState } from "./types";

export function createInitialState(): GameState {
  const map = getMap(START_MAP_ID);
  return { mapId: map.id, player: { ...map.spawn }, flags: {} };
}

/** Stub: persists state to localStorage. */
export function save(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable */
  }
}

/** Stub: returns the saved state, or null. */
export function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as GameState) : null;
  } catch {
    return null;
  }
}

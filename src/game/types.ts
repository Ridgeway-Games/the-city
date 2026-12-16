export type { CityRegion, Dream, DreamShape } from "./schema";
export type { DialogueChoice, DialogueNode, ExitDef, Gives, Interactable, InteractableVariant, MapDef, NpcDef } from "./schema";

export type Direction = "up" | "down" | "left" | "right";
export type Action = Direction | "confirm" | "cancel" | "select";
export type TimeOfDay = "day" | "dusk" | "night";
export type Avatar = "a" | "b";

export type GameMode = "title" | "avatar" | "cutscene" | "playing" | "dialogue" | "choice" | "show" | "dream" | "ending" | "menu";

/** The whole persistent game state. Must stay JSON-serialisable. */
export interface GameState {
  mapId: string;
  player: { x: number; y: number; facing: Direction };
  flags: Record<string, boolean>;
  discovered: string[];
  time: TimeOfDay;
  /** Milliseconds of play spent in the current dusk. */
  duskMs: number;
  avatar: Avatar | null;
  fragments: string[];
  dreamsRead: string[];
  inventory: string[];
  revealedRegions: string[];
  notes: string[];
  settings: Settings;
}

export interface Settings {
  /** 0 to 1. */
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

import type { PaletteName } from "./palette";

export type Direction = "up" | "down" | "left" | "right";
export type Action = Direction | "confirm" | "cancel";

/** Engine modes. Add "journal" here (and a handler in engine.ts) later. */
export type GameMode = "title" | "playing" | "dialogue";

export interface NpcDef {
  id: string;
  x: number;
  y: number;
  facing: Direction;
  dialogue: string;
  /** Key characters are drawn with the accent colour. */
  key?: boolean;
}

export interface ExitDef {
  x: number;
  y: number;
  toMap: string;
  toX: number;
  toY: number;
  facing?: Direction;
}

export interface MapDef {
  id: string;
  name: string;
  palette?: PaletteName;
  width: number;
  height: number;
  spawn: { x: number; y: number; facing: Direction };
  ground: number[][];
  objects: number[][];
  collision: number[][];
  npcs: NpcDef[];
  exits: ExitDef[];
}

export interface DialogueNode {
  id: string;
  /** Flag names that must be set; prefix with "!" to require a flag to be unset. */
  requires?: string[];
  /** Flags set when the node finishes. */
  sets?: string[];
  lines: string[];
}

/** The whole persistent game state. Must stay JSON-serialisable. */
export interface GameState {
  mapId: string;
  player: { x: number; y: number; facing: Direction };
  flags: Record<string, boolean>;
}

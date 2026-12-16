import type { ColorRole, Palette } from "./palette";
import { OBJECT } from "./tiles";
import type { TimeOfDay } from "./types";

type Ctx = CanvasRenderingContext2D;

/** What scenery needs to know about the world to draw itself. */
export interface SceneEnv {
  clock: TimeOfDay;
  /** The small east gate has been unlatched. */
  gateOpen: boolean;
  /** Interior maps: windows look out, not in. */
  indoor: boolean;
}

/** Chapter 1 scenery, drawn from palette roles. px, py is the top-left of the object's first tile. */
export function drawScenery(ctx: Ctx, pal: Palette, id: number, px: number, py: number, env: SceneEnv): void {
  const r = (role: ColorRole, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = pal[role];
    ctx.fillRect(Math.round(px + x), Math.round(py + y), w, h);
  };
  const lit = env.clock !== "day";
  const night = env.clock === "night";
  switch (id) {
    case OBJECT.REEDS:
      for (let i = 0; i < 5; i++) {
        const d = (i % 2) * 2;
        r("field", 2 + i * 3, 4 + d, 1, 12 - d);
        r("earth_mid", 2 + i * 3, 2 + d, 1, 2);
      }
      break;
    case OBJECT.WELL:
      r("earth_dark", 2, 1, 1, 7); r("earth_dark", 13, 1, 1, 7); r("earth_dark", 2, 1, 12, 1);
      r("chalk", 8, 2, 1, 5);
      r("stone", 2, 7, 12, 8); r("water_dark", 4, 9, 8, 4); r("shadow", 7, 7, 3, 2);
      break;
    case OBJECT.LANTERN:
      r("shadow", 7, 6, 2, 9); r("shadow", 6, 14, 4, 1); r("ink", 4, 0, 8, 1);
      r(lit ? "accent" : "stone", 5, 1, 6, 5); r("ink", 5, 6, 6, 1);
      break;
    case OBJECT.SUNDIAL:
      r("stone", 4, 10, 8, 5); r("chalk", 3, 7, 10, 3); r("ink", 8, 4, 1, 3);
      if (night) r("ink", 3, 8, 5, 1);
      break;
    case OBJECT.NOTICE_BOARD:
      r("earth_dark", 2, 4, 1, 11); r("earth_dark", 13, 4, 1, 11); r("earth_mid", 1, 3, 14, 8);
      r("chalk", 3, 4, 3, 4); r("chalk", 8, 5, 4, 3); r("paper", 7, 8, 2, 2);
      break;
    case OBJECT.BELL_POST:
      r("earth_dark", 6, 3, 2, 12); r("earth_dark", 6, 3, 7, 1);
      r("clay", 10, 4, 4, 4); r("clay", 9, 8, 6, 1); r("ink", 12, 9, 1, 1);
      break;
    case OBJECT.SCARECROW:
      r("earth_dark", 7, 6, 2, 9); r("earth_dark", 2, 7, 12, 1); r("clay", 5, 6, 6, 6);
      r("field", 6, 1, 4, 4); r("earth_dark", 5, 0, 6, 1); r("ink", 8, 7, 1, 1); r("ink", 7, 9, 1, 1);
      break;
    case OBJECT.STOOL:
      r("earth_mid", 4, 8, 8, 2); r("earth_dark", 5, 10, 1, 5); r("earth_dark", 10, 10, 1, 5);
      break;
    case OBJECT.FIREWOOD:
      r("earth_mid", 2, 10, 12, 4); r("earth_mid", 3, 6, 10, 4); r("earth_mid", 5, 3, 6, 3);
      for (const [x, y] of [[3, 11], [8, 11], [12, 11], [5, 7], [10, 7], [7, 4]] as const) r("earth_dark", x, y, 2, 2);
      break;
    case OBJECT.WHEELBARROW:
      r("stone", 4, 4, 3, 3); r("stone", 7, 3, 3, 4); r("stone", 10, 5, 2, 2);
      r("earth_mid", 3, 7, 10, 4); r("earth_dark", 12, 9, 3, 1); r("earth_dark", 11, 11, 1, 3); r("ink", 2, 11, 3, 3);
      break;
    case OBJECT.GREAT_GATE:
      r("shadow", 0, 0, 64, 64); r("stone", 0, 0, 64, 3);
      r("earth_dark", 3, 4, 28, 60); r("earth_dark", 33, 4, 28, 60);
      for (let i = 0; i < 8; i++) r("earth_mid", 6 + i * 7 + (i > 3 ? 2 : 0), 6, 1, 56);
      r("ink", 3, 18, 58, 2); r("ink", 3, 46, 58, 2); r("ink", 31, 4, 2, 60);
      if (night) {
        // A seam of moonlight under the gate, and something small lying across it.
        r("chalk", 5, 62, 54, 2); r("ink", 27, 61, 9, 3);
      }
      break;
    case OBJECT.ANVIL:
      r("ink", 7, 2, 5, 2); r("earth_dark", 9, 4, 1, 2);
      r("chalk", 1, 7, 2, 1); r("chalk", 3, 6, 10, 3); r("shadow", 5, 9, 6, 2); r("shadow", 4, 11, 8, 3);
      break;
    case OBJECT.FORGE:
      r("ink", 10, 0, 12, 6); r("shadow", 1, 6, 30, 26); r("earth_dark", 1, 6, 30, 2); r("ink", 7, 16, 18, 12);
      r("clay", 9, 24, 14, 3); r("field", 12, 25, 4, 1); r("field", 18, 24, 2, 1);
      break;
    case OBJECT.BELLOWS:
      r("earth_dark", 1, 5, 3, 2); r("earth_mid", 3, 6, 10, 7); r("stone", 13, 9, 3, 2);
      r("ink", 5, 8, 6, 1); r("ink", 5, 10, 6, 1);
      break;
    case OBJECT.GRINDSTONE:
      r("earth_dark", 3, 20, 3, 12); r("earth_dark", 26, 20, 3, 12); r("earth_dark", 3, 18, 26, 3);
      r("shadow", 7, 3, 18, 18); r("chalk", 9, 5, 14, 14); r("stone", 9, 11, 14, 1); r("stone", 15, 5, 1, 14);
      r("accent", 15, 11, 2, 2);
      break;
    case OBJECT.KNIFE_WALL:
      r("ink", 0, 2, 16, 1);
      for (let i = 0; i < 4; i++) {
        const d = (i % 2) * 2;
        r("chalk", 2 + i * 4, 3, 1, 7 + d); r("earth_mid", 2 + i * 4, 10 + d, 1, 3);
      }
      break;
    case OBJECT.TOOL_RACK:
      r("earth_mid", 2, 2, 12, 28);
      for (const [x, y, h] of [[4, 4, 10], [7, 4, 8], [11, 4, 12], [4, 17, 9], [8, 17, 7], [11, 18, 6]] as const) r("chalk", x, y, 1, h);
      r("chalk", 6, 12, 3, 1); r("chalk", 10, 24, 3, 1);
      break;
    case OBJECT.TABLE:
      r("earth_mid", 1, 5, 30, 5); r("earth_dark", 2, 10, 2, 5); r("earth_dark", 28, 10, 2, 5);
      r("paper", 12, 2, 9, 4); r("ink", 16, 2, 1, 4); r("ink", 23, 3, 3, 1);
      break;
    case OBJECT.BARREL:
      r("earth_mid", 3, 3, 10, 12); r("ink", 3, 5, 10, 1); r("ink", 3, 11, 10, 1); r("water_dark", 4, 3, 8, 2);
      break;
    case OBJECT.COT:
      r("earth_dark", 1, 8, 30, 6); r("clay", 8, 6, 22, 5); r("paper", 2, 6, 6, 4);
      break;
    case OBJECT.WINDOW:
      if (!env.indoor) { r("paper", 0, 0, 16, 16); r("shadow", 0, 0, 16, 2); }
      r("earth_dark", 3, 4, 10, 9);
      if (env.indoor) r(night ? "chalk" : "stone", 4, 5, 8, 7);
      else {
        // A candle burns in every hut window.
        r(lit ? "field" : "water_dark", 4, 5, 8, 7); r("clay", 7, 9, 2, 3); r("field", 7, 8, 2, 1);
      }
      r("earth_dark", 8, 5, 1, 7);
      break;
    case OBJECT.LOOM:
      r("paper", 0, 0, 16, 16); r("shadow", 0, 0, 16, 2); r("earth_dark", 2, 3, 12, 11);
      r(night ? "field" : "ink", 3, 4, 10, 9);
      r("earth_mid", 4, 5, 1, 7); r("earth_mid", 11, 5, 1, 7); r("earth_mid", 4, 5, 8, 1);
      r(lit ? "field" : "chalk", 6, 6, 1, 6); r(lit ? "field" : "chalk", 8, 6, 1, 6);
      if (night) r("clay", 9, 9, 2, 3);
      break;
    case OBJECT.CRATE:
      r("chalk", 4, 2, 2, 3); r("chalk", 8, 3, 2, 2); r("chalk", 11, 2, 1, 3);
      r("earth_mid", 2, 5, 12, 10); r("ink", 2, 5, 12, 1); r("ink", 2, 9, 12, 1);
      break;
    case OBJECT.WHETSTONES:
      r("chalk", 3, 11, 10, 3); r("chalk", 5, 8, 7, 3); r("chalk", 7, 6, 4, 2);
      r("shadow", 6, 12, 3, 1); r("shadow", 8, 9, 2, 1); r("shadow", 3, 14, 10, 1);
      break;
    case OBJECT.FENCE_GATE:
      r("earth_dark", 2, 0, 2, 32); r("earth_dark", 12, 0, 2, 32);
      if (env.gateOpen) for (const y of [6, 14, 22]) r("earth_mid", 12, y, 4, 2);
      else {
        for (const y of [6, 14, 22]) r("earth_mid", 0, y, 16, 2);
        r("accent", 7, 12, 3, 5);
      }
      break;
    case OBJECT.BROOM:
      r("earth_dark", 8, 1, 1, 10); r("stone", 6, 11, 5, 4);
      break;
    case OBJECT.NUMBERED_STONE:
      r("stone", 4, 8, 8, 6); r("stone", 5, 7, 6, 1); r("chalk", 7, 10, 2, 2);
      break;
  }
}

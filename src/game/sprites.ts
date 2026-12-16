import type { ColorRole, Palette } from "./palette";
import type { Direction } from "./types";

type Ctx = CanvasRenderingContext2D;

export interface NpcLook {
  /** Size in tiles; the figure is scaled to fill it. */
  w: number;
  h: number;
  facing: Direction;
  /** Key characters wear the accent colour. */
  key: boolean;
  sprite: string;
}

const BODY: Record<string, ColorRole> = {
  wellkeeper: "stone", child: "field", sweeper: "earth_mid", watcher: "shadow", weaver: "water_dark",
};

/** Townsfolk, each with its own silhouette. px, py is the top-left corner of the footprint. */
export function drawNpc(ctx: Ctx, pal: Palette, px: number, py: number, n: NpcLook): void {
  const r = (role: ColorRole, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = pal[role];
    ctx.fillRect(Math.round(px + x * n.w), Math.round(py + y * n.h), w * n.w, h * n.h);
  };
  const body: ColorRole = n.key ? "accent" : (BODY[n.sprite] ?? "clay");
  const small = n.sprite === "child";
  const seated = n.sprite === "watcher";
  // Head top and body top, in sixteenths of the footprint.
  const head = small ? 6 : seated ? 4 : 2;
  const torso = head + 5;
  r("shadow", 4, 14, 8, 2);
  r(body, small ? 5 : 4, torso, small ? 6 : 8, 14 - torso);
  r("paper", 5, head, 6, small ? 5 : 6);
  if (n.facing === "down") { r("ink", 6, head + 3, 1, 1); r("ink", 9, head + 3, 1, 1); }
  else if (n.facing === "left") r("ink", 5, head + 3, 1, 1);
  else if (n.facing === "right") r("ink", 10, head + 3, 1, 1);
  else r("ink", 5, head, 6, 3);
  switch (n.sprite) {
    case "wellkeeper": // headscarf and long skirt
      r("chalk", 4, 1, 8, 3); r("chalk", 4, 4, 1, 4); r("chalk", 11, 4, 1, 4); r("stone", 3, 11, 10, 3);
      break;
    case "child": // pigtails
      r("ink", 5, 5, 6, 2); r("ink", 4, 7, 1, 3); r("ink", 11, 7, 1, 3);
      break;
    case "sweeper": { // flat cap and broom
      const bx = n.facing === "right" ? 13 : 2;
      r("earth_dark", 4, 1, 8, 2); r("earth_dark", n.facing === "right" ? 10 : 3, 2, 3, 1);
      r("earth_dark", bx, 4, 1, 9); r("stone", bx - 1, 13, 3, 2);
      break;
    }
    case "watcher": // wide hat, cloak, the stool beneath
      r("ink", 2, 4, 12, 1); r("ink", 5, 2, 6, 2); r("shadow", 3, 10, 10, 4);
      r("earth_dark", 5, 14, 1, 2); r("earth_dark", 10, 14, 1, 2);
      break;
    case "weaver": // hair in a bun, pale shawl
      r("ink", 5, 1, 6, 2); r("ink", 7, 0, 3, 1); r("chalk", 4, 7, 8, 2);
      break;
    case "gatekeeper": // broad shoulders, apron, beard
      r("ink", 5, 1, 6, 2); r(body, 2, 7, 12, 3); r("earth_dark", 5, 9, 6, 5);
      if (n.facing !== "up") r("chalk", 5, 6, 6, 3);
      break;
    default:
      r("ink", 5, 1, 6, 2);
  }
}

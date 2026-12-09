import { SCREEN_HEIGHT, SCREEN_WIDTH, TILE_SIZE as T } from "./config";
import type { ColorRole, Palette } from "./palette";
import { GROUND, OBJECT } from "./tiles";
import type { Direction, MapDef } from "./types";

type Ctx = CanvasRenderingContext2D;

function rect(ctx: Ctx, pal: Palette, role: ColorRole, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = pal[role];
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function drawGround(ctx: Ctx, pal: Palette, id: number, px: number, py: number, tx: number, ty: number, t: number) {
  const def = GROUND[id] ?? GROUND[0]!;
  rect(ctx, pal, def.base, px, py, T, T);
  if (!def.detail) return;
  if (id === 3) {
    // Slow ripple that drifts very gently.
    const o = Math.floor(t / 900 + tx + ty * 2) % 4;
    rect(ctx, pal, def.detail, px + 2 + o * 2, py + 5, 4, 1);
    rect(ctx, pal, def.detail, px + 9 - o, py + 11, 4, 1);
  } else if (id === 2) {
    if ((tx + ty) % 2 === 0) rect(ctx, pal, def.detail, px + 4, py + 10, 1, 1);
    else rect(ctx, pal, def.detail, px + 11, py + 4, 1, 1);
  } else {
    const s = (tx * 13 + ty * 7) % 5;
    rect(ctx, pal, def.detail, px + 3 + s, py + 4 + s, 1, 2);
    rect(ctx, pal, def.detail, px + 11 - s, py + 12 - s, 1, 2);
  }
}

function drawObject(ctx: Ctx, pal: Palette, id: number, px: number, py: number) {
  switch (id) {
    case OBJECT.TREE:
      rect(ctx, pal, "earth_dark", px + 7, py + 11, 2, 4);
      rect(ctx, pal, "grass_dark", px + 2, py + 1, 12, 11);
      rect(ctx, pal, "shadow", px + 2, py + 10, 12, 2);
      rect(ctx, pal, "grass_mid", px + 4, py + 3, 3, 2);
      break;
    case OBJECT.ROOF:
      rect(ctx, pal, "earth_mid", px, py, T, T);
      for (let i = 3; i < T; i += 5) rect(ctx, pal, "earth_dark", px, py + i, T, 1);
      break;
    case OBJECT.WALL:
      rect(ctx, pal, "paper", px, py, T, T);
      rect(ctx, pal, "shadow", px, py, T, 2);
      rect(ctx, pal, "ink", px + 4, py + 5, 4, 4);
      break;
    case OBJECT.DOOR:
      rect(ctx, pal, "paper", px, py, T, T);
      rect(ctx, pal, "shadow", px, py, T, 2);
      rect(ctx, pal, "accent", px + 4, py + 4, 8, 12);
      rect(ctx, pal, "ink", px + 9, py + 10, 1, 1);
      break;
    case OBJECT.FENCE:
      rect(ctx, pal, "earth_mid", px, py + 6, T, 2);
      rect(ctx, pal, "earth_mid", px, py + 11, T, 2);
      rect(ctx, pal, "earth_dark", px + 2, py + 4, 2, 11);
      rect(ctx, pal, "earth_dark", px + 11, py + 4, 2, 11);
      break;
    case OBJECT.GATE:
      rect(ctx, pal, "stone", px, py + 2, 2, 14);
      rect(ctx, pal, "stone", px + 14, py + 2, 2, 14);
      for (let i = 3; i < 14; i += 3) rect(ctx, pal, "shadow", px + i, py + 5, 1, 10);
      rect(ctx, pal, "shadow", px + 2, py + 5, 12, 1);
      break;
  }
}

/** Simple figure. Body colour distinguishes player, NPCs and key characters. */
export function drawCharacter(ctx: Ctx, pal: Palette, px: number, py: number, facing: Direction, body: ColorRole) {
  rect(ctx, pal, "shadow", px + 4, py + 14, 8, 2);
  rect(ctx, pal, body, px + 4, py + 7, 8, 7);
  rect(ctx, pal, "paper", px + 5, py + 2, 6, 6);
  rect(ctx, pal, "ink", px + 5, py + 1, 6, 2);
  if (facing === "down") {
    rect(ctx, pal, "ink", px + 6, py + 5, 1, 1);
    rect(ctx, pal, "ink", px + 9, py + 5, 1, 1);
  } else if (facing === "left") rect(ctx, pal, "ink", px + 5, py + 5, 1, 1);
  else if (facing === "right") rect(ctx, pal, "ink", px + 10, py + 5, 1, 1);
  else rect(ctx, pal, "ink", px + 5, py + 2, 6, 3);
}

export interface RenderView {
  map: MapDef;
  pal: Palette;
  /** Player position in pixels (fractional while moving). */
  playerPx: number;
  playerPy: number;
  facing: Direction;
  time: number;
}

export function renderWorld(ctx: Ctx, v: RenderView) {
  const { map, pal } = v;
  const mapW = map.width * T;
  const mapH = map.height * T;
  const camX = Math.round(Math.max(0, Math.min(mapW - SCREEN_WIDTH, v.playerPx + T / 2 - SCREEN_WIDTH / 2)));
  const camY = Math.round(Math.max(0, Math.min(mapH - SCREEN_HEIGHT, v.playerPy + T / 2 - SCREEN_HEIGHT / 2)));

  rect(ctx, pal, "ink", 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  const x0 = Math.floor(camX / T), y0 = Math.floor(camY / T);
  const x1 = Math.min(map.width - 1, x0 + SCREEN_WIDTH / T + 1);
  const y1 = Math.min(map.height - 1, y0 + Math.ceil(SCREEN_HEIGHT / T) + 1);
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++) {
      drawGround(ctx, pal, map.ground[ty]?.[tx] ?? 0, tx * T - camX, ty * T - camY, tx, ty, v.time);
      const o = map.objects[ty]?.[tx] ?? 0;
      if (o) drawObject(ctx, pal, o, tx * T - camX, ty * T - camY);
    }
  for (const n of map.npcs) drawCharacter(ctx, pal, n.x * T - camX, n.y * T - camY, n.facing, n.key ? "accent" : "clay");
  drawCharacter(ctx, pal, v.playerPx - camX, v.playerPy - camY, v.facing, "water_dark");
}

export function renderTitle(ctx: Ctx, pal: Palette) {
  rect(ctx, pal, "ink", 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  rect(ctx, pal, "grass_dark", 0, 100, SCREEN_WIDTH, 44);
  rect(ctx, pal, "water_dark", 0, 120, SCREEN_WIDTH, 24);
  rect(ctx, pal, "shadow", 0, 99, SCREEN_WIDTH, 1);
  rect(ctx, pal, "accent", 112, 84, 3, 4);
}

import { SCREEN_HEIGHT, SCREEN_WIDTH, TILE_SIZE as T, TITLE_LOOP_MS } from "./config";
import type { ColorRole, Palette } from "./palette";
import { drawScenery, type SceneEnv } from "./scenery";
import { drawNpc } from "./sprites";
import { GROUND, OBJECT, OBJECT_SIZE } from "./tiles";
import type { Avatar, Direction, DreamShape, MapDef, TimeOfDay } from "./types";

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
  } else if (id === 8) {
    // Flagstones.
    rect(ctx, pal, def.detail, px, py + 15, T, 1);
    rect(ctx, pal, def.detail, px + (ty % 2 === 0 ? 7 : 15), py, 1, T);
  } else if (id === 10) {
    // Great courses of stone, too tall to see the top of.
    rect(ctx, pal, def.detail, px, py + 7, T, 1);
    rect(ctx, pal, def.detail, px, py + 15, T, 1);
    rect(ctx, pal, def.detail, px + (tx % 2 === 0 ? 4 : 12), py, 1, 7);
    rect(ctx, pal, def.detail, px + (tx % 2 === 0 ? 12 : 4), py + 8, 1, 7);
  } else if (id === 11) {
    rect(ctx, pal, def.detail, px + 7, py, 2, T);
    rect(ctx, pal, def.detail, px, py + 14, T, 2);
  } else if (id === 2) {
    if ((tx + ty) % 2 === 0) rect(ctx, pal, def.detail, px + 4, py + 10, 1, 1);
    else rect(ctx, pal, def.detail, px + 11, py + 4, 1, 1);
  } else {
    const s = (tx * 13 + ty * 7) % 5;
    rect(ctx, pal, def.detail, px + 3 + s, py + 4 + s, 1, 2);
    rect(ctx, pal, def.detail, px + 11 - s, py + 12 - s, 1, 2);
  }
}

function drawObject(ctx: Ctx, pal: Palette, id: number, px: number, py: number, env: SceneEnv) {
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
    case OBJECT.BENCH:
      rect(ctx, pal, "earth_dark", px + 1, py + 4, 1, 11);
      rect(ctx, pal, "earth_dark", px + 14, py + 4, 1, 11);
      rect(ctx, pal, "earth_mid", px + 1, py + 4, 14, 2);
      rect(ctx, pal, "earth_mid", px + 1, py + 8, 14, 3);
      break;
    case OBJECT.SIGNPOST:
      rect(ctx, pal, "earth_dark", px + 7, py + 5, 2, 10);
      rect(ctx, pal, "chalk", px + 2, py + 2, 12, 5);
      rect(ctx, pal, "ink", px + 4, py + 4, 8, 1);
      break;
    case OBJECT.GATE:
      rect(ctx, pal, "stone", px, py + 2, 2, 14);
      rect(ctx, pal, "stone", px + 14, py + 2, 2, 14);
      for (let i = 3; i < 14; i += 3) rect(ctx, pal, "shadow", px + i, py + 5, 1, 10);
      rect(ctx, pal, "shadow", px + 2, py + 5, 12, 1);
      break;
    default:
      drawScenery(ctx, pal, id, px, py, env);
  }
}

export interface FigureOptions {
  /** Both travellers wear hats; "a" wears blue and "b" dusky pink. */
  variant?: Avatar;
  /** Size in tiles; the figure is scaled to fill it. */
  w?: number;
  h?: number;
}

/** Simple figure. Body colour distinguishes player, NPCs and key characters. px, py is its top-left corner. */
export function drawCharacter(ctx: Ctx, pal: Palette, px: number, py: number, facing: Direction, body: ColorRole, o: FigureOptions = {}) {
  const kx = o.w ?? 1, ky = o.h ?? 1;
  const r = (role: ColorRole, x: number, y: number, w: number, h: number) => rect(ctx, pal, role, px + x * kx, py + y * ky, w * kx, h * ky);
  r("shadow", 4, 14, 8, 2);
  r(o.variant === "b" ? "traveller_pink" : body, 4, 7, 8, 7);
  r("paper", 5, 2, 6, 6);
  if (facing === "down") {
    r("ink", 6, 5, 1, 1);
    r("ink", 9, 5, 1, 1);
  } else if (facing === "left") r("ink", 5, 5, 1, 1);
  else if (facing === "right") r("ink", 10, 5, 1, 1);
  else r("ink", 5, 2, 6, 3);
  if (o.variant) {
    r("earth_dark", 5, 0, 6, 2);
    r("earth_dark", 3, 2, 10, 1);
  } else r("ink", 5, 1, 6, 2);
}

/** Small sun, dusk or moon glyph in the top-right corner. */
function drawClock(ctx: Ctx, pal: Palette, clock: TimeOfDay) {
  const x = SCREEN_WIDTH - 14, y = 3;
  rect(ctx, pal, "ink", x, y, 11, 11);
  if (clock === "day") {
    rect(ctx, pal, "field", x + 3, y + 3, 5, 5);
    for (const [dx, dy] of [[5, 1], [5, 9], [1, 5], [9, 5]] as const) rect(ctx, pal, "field", x + dx, y + dy, 1, 1);
  } else if (clock === "dusk") {
    rect(ctx, pal, "clay", x + 3, y + 3, 5, 1);
    rect(ctx, pal, "clay", x + 2, y + 4, 7, 3);
    rect(ctx, pal, "stone", x + 1, y + 7, 9, 1);
  } else {
    rect(ctx, pal, "chalk", x + 3, y + 2, 5, 7);
    rect(ctx, pal, "ink", x + 5, y + 2, 3, 5);
  }
}

export interface RenderNpc {
  x: number;
  y: number;
  w: number;
  h: number;
  facing: Direction;
  key: boolean;
  sprite: string;
}

/** True on the first tile of a piece of scenery that spans several tiles. */
function isAnchor(map: MapDef, id: number, tx: number, ty: number, size: readonly [number, number]): boolean {
  let dx = 0, dy = 0;
  while (map.objects[ty]?.[tx - dx - 1] === id) dx++;
  while (map.objects[ty - dy - 1]?.[tx] === id) dy++;
  return dx % size[0] === 0 && dy % size[1] === 0;
}

export interface RenderView {
  map: MapDef;
  pal: Palette;
  /** Player position in pixels (fractional while moving). */
  playerPx: number;
  playerPy: number;
  facing: Direction;
  avatar: Avatar;
  /** Animation clock in milliseconds. */
  time: number;
  /** Time of day shown by the corner glyph. */
  clock: TimeOfDay;
  /** NPCs present right now, already resolved for the time of day. */
  npcs: RenderNpc[];
  /** The small east gate has been unlatched. */
  gateOpen: boolean;
  /** 0 to 1: how far the screen is faded to ink. */
  fade: number;
}

export function renderWorld(ctx: Ctx, v: RenderView) {
  const { map, pal } = v;
  const mapW = map.width * T;
  const mapH = map.height * T;
  const camX = Math.round(Math.max(0, Math.min(mapW - SCREEN_WIDTH, v.playerPx + T / 2 - SCREEN_WIDTH / 2)));
  const camY = Math.round(Math.max(0, Math.min(mapH - SCREEN_HEIGHT, v.playerPy + T / 2 - SCREEN_HEIGHT / 2)));

  rect(ctx, pal, "ink", 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  // Only the tiles in view, plus a one-tile margin, are drawn.
  const x0 = Math.max(0, Math.floor(camX / T) - 1), y0 = Math.max(0, Math.floor(camY / T) - 1);
  const x1 = Math.min(map.width - 1, Math.floor((camX + SCREEN_WIDTH) / T) + 1);
  const y1 = Math.min(map.height - 1, Math.floor((camY + SCREEN_HEIGHT) / T) + 1);
  for (let ty = y0; ty <= y1; ty++)
    for (let tx = x0; tx <= x1; tx++)
      drawGround(ctx, pal, map.ground[ty]?.[tx] ?? 0, tx * T - camX, ty * T - camY, tx, ty, v.time);
  const env: SceneEnv = { clock: v.clock, gateOpen: v.gateOpen, indoor: map.palette === "interior" };
  // Large scenery is drawn from its first tile, which may sit a few tiles outside the view.
  for (let ty = Math.max(0, y0 - 3); ty <= y1; ty++)
    for (let tx = Math.max(0, x0 - 3); tx <= x1; tx++) {
      const o = map.objects[ty]?.[tx] ?? 0;
      if (!o) continue;
      const size = OBJECT_SIZE[o];
      if (size ? !isAnchor(map, o, tx, ty, size) : tx < x0 || ty < y0) continue;
      drawObject(ctx, pal, o, tx * T - camX, ty * T - camY, env);
    }
  for (const n of v.npcs) {
    if (n.x + n.w - 1 < x0 || n.x > x1 || n.y < y0 || n.y - n.h + 1 > y1) continue;
    drawNpc(ctx, pal, n.x * T - camX, (n.y - n.h + 1) * T - camY, n);
  }
  drawCharacter(ctx, pal, v.playerPx - camX, v.playerPy - camY, v.facing, "water_dark", { variant: v.avatar });
  drawClock(ctx, pal, v.clock);
  if (v.fade > 0) {
    ctx.globalAlpha = Math.min(1, v.fade);
    rect(ctx, pal, "ink", 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    ctx.globalAlpha = 1;
  }
}

export function renderTitle(ctx: Ctx, pal: Palette, shapes: DreamShape[], time: number, avatar: Avatar = "a") {
  const phase = (time % TITLE_LOOP_MS) / TITLE_LOOP_MS * Math.PI * 2;
  const breath = (1 - Math.cos(phase)) / 2;
  // Reuse the actual dream artwork, never the screenshot's case or caption.
  renderDream(ctx, pal, shapes.map((shape) => {
    if (shape.role === "water") return { ...shape, role: avatar === "b" ? "traveller_pink" as const : "water_dark" as const };
    if (shape.type === "rect" && shape.role === "accent") {
      const widening = Math.round(breath * 2);
      return { ...shape, x: shape.x - widening, w: shape.w + widening * 2 };
    }
    return shape;
  }), 0);
  // A faint, slowly drifting veil across the ground; all colours remain palette roles.
  ctx.globalAlpha = 0.12;
  rect(ctx, pal, "stone", -20 + Math.round(Math.sin(phase) * 12), 84, 110, 2);
  rect(ctx, pal, "stone", 85 - Math.round(Math.sin(phase) * 12), 88, 95, 1);
  ctx.globalAlpha = 1;
}

/** "Choose your soul": the two avatars side by side, the chosen one framed. */
export const AVATAR_SLOTS = [{ x: 24, y: 56 }, { x: 88, y: 56 }] as const;
export const AVATAR_SCALE = 3;

export function renderAvatarSelect(ctx: Ctx, pal: Palette, cursor: number) {
  rect(ctx, pal, "ink", 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  const size = T * AVATAR_SCALE;
  AVATAR_SLOTS.forEach((slot, i) => {
    if (cursor === i) {
      rect(ctx, pal, "chalk", slot.x - 4, slot.y - 4, size + 8, size + 8);
      rect(ctx, pal, "ink", slot.x - 3, slot.y - 3, size + 6, size + 6);
    }
    drawCharacter(ctx, pal, slot.x, slot.y, "down", "water_dark", { variant: i === 0 ? "a" : "b", w: AVATAR_SCALE, h: AVATAR_SCALE });
  });
}

/** One dream vignette: simple shapes on black, faded by alpha (1 = fully black). */
export function renderDream(ctx: Ctx, pal: Palette, shapes: DreamShape[], alpha: number) {
  rect(ctx, pal, "ink", 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
  for (const s of shapes) {
    if (s.type === "rect") rect(ctx, pal, s.role, s.x, s.y, s.w, s.h);
    else if (s.type === "pixel") rect(ctx, pal, s.role, s.x, s.y, 1, 1);
    else if (s.type === "circle") {
      for (let dy = -s.r; dy <= s.r; dy++) {
        const half = Math.floor(Math.sqrt(s.r * s.r - dy * dy));
        rect(ctx, pal, s.role, s.x - half, s.y + dy, half * 2 + 1, 1);
      }
    } else {
      const steps = Math.max(Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1), 1);
      for (let i = 0; i <= steps; i++) rect(ctx, pal, s.role, s.x1 + ((s.x2 - s.x1) * i) / steps, s.y1 + ((s.y2 - s.y1) * i) / steps, 1, 1);
    }
  }
  if (alpha > 0) {
    ctx.globalAlpha = Math.min(1, alpha);
    rect(ctx, pal, "ink", 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    ctx.globalAlpha = 1;
  }
}

export function renderBlank(ctx: Ctx, pal: Palette) {
  rect(ctx, pal, "ink", 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
}

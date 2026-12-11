import { MOVE_DURATION_MS, TEXT_SPEED_CPS, TILE_SIZE } from "./config";
import { findDialogue } from "./dialogue";
import { setFlag } from "./flags";
import { Input } from "./input";
import { getMap, isBlocked } from "./maps";
import { getPalette, PALETTE_NAMES, type PaletteName } from "./palette";
import { renderTitle, renderWorld } from "./render";
import { createInitialState, load, save } from "./state";
import { playSfx } from "./audio";
import { rememberLine } from "./journal";
import type { Action, DialogueNode, Direction, GameMode, GameState } from "./types";

const DELTA: Record<Direction, [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};

/** What the React UI needs to draw overlays. */
export interface UiSnapshot {
  mode: GameMode;
  paletteName: PaletteName;
  text: string;
  textDone: boolean;
  hasMore: boolean;
  discovered: string[];
}

interface DialogueRun {
  node: DialogueNode;
  line: number;
  chars: number;
}

export class Engine {
  readonly input = new Input();
  state: GameState = createInitialState();
  mode: GameMode = "title";
  private move: { fromX: number; fromY: number; t: number } | null = null;
  private dialogue: DialogueRun | null = null;
  private paletteOverride: PaletteName | null = null;
  private listeners = new Set<(s: UiSnapshot) => void>();
  private lastSnapKey = "";
  private savedKey = "";
  private resumeMode: GameMode = "playing";
  private menuActionHandler: ((action: Action) => boolean) | null = null;

  /** The React menu consumes navigation while the engine remains paused. */
  setMenuActionHandler(handler: ((action: Action) => boolean) | null): void {
    this.menuActionHandler = handler;
  }

  restore(): void {
    const saved = load();
    if (saved) this.state = saved;
    this.emit();
  }

  persist(): void {
    save(this.state);
  }

  toggleMenu(): void {
    if (this.mode === "menu") this.mode = this.resumeMode;
    else {
      this.resumeMode = this.mode;
      this.mode = "menu";
    }
    this.emit();
  }

  constructor() {
    this.input.onDevKey("KeyP", () => this.cyclePalette());
  }

  get map() {
    return getMap(this.state.mapId);
  }

  get paletteName(): PaletteName {
    return this.paletteOverride ?? this.map.palette ?? "day";
  }

  subscribe(fn: (s: UiSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  /** Dev: cycle palettes to preview them. */
  cyclePalette(): void {
    const i = PALETTE_NAMES.indexOf(this.paletteName);
    this.paletteOverride = PALETTE_NAMES[(i + 1) % PALETTE_NAMES.length] ?? "day";
  }

  update(dt: number): void {
    const actions = this.input.consume();
    if (actions.includes("select")) {
      this.toggleMenu();
      return;
    }
    if (this.mode === "menu") {
      let cancelHandled = false;
      for (const action of actions) {
        const handled = this.menuActionHandler?.(action) ?? false;
        if (action === "cancel" && handled) cancelHandled = true;
      }
      if (actions.includes("cancel") && !cancelHandled) this.toggleMenu();
      return;
    }
    if (this.mode === "title") {
      if (actions.length) this.mode = "playing";
    } else if (this.mode === "playing") this.updatePlaying(dt, actions);
    else if (this.mode === "dialogue") this.updateDialogue(dt, actions);
    this.emit();
  }

  private updatePlaying(dt: number, actions: Action[]): void {
    const p = this.state.player;
    if (this.move) {
      this.move.t += dt / MOVE_DURATION_MS;
      if (this.move.t >= 1) {
        this.move = null;
        this.checkExit();
      } else return;
    }
    if (actions.includes("confirm")) {
      this.tryTalk();
      return;
    }
    const tapped = actions.filter((a): a is Direction => a in DELTA).pop();
    const dir = this.input.heldDirection() ?? tapped;
    if (!dir) return;
    p.facing = dir;
    const [dx, dy] = DELTA[dir];
    if (!isBlocked(this.map, p.x + dx, p.y + dy)) {
      this.move = { fromX: p.x, fromY: p.y, t: 0 };
      p.x += dx;
      p.y += dy;
    }
  }

  private checkExit(): void {
    const p = this.state.player;
    const exit = this.map.exits.find((e) => e.x === p.x && e.y === p.y);
    if (!exit) return;
    this.state.mapId = exit.toMap;
    this.paletteOverride = null;
    p.x = exit.toX;
    p.y = exit.toY;
    if (exit.facing) p.facing = exit.facing;
  }

  private tryTalk(): void {
    const p = this.state.player;
    const [dx, dy] = DELTA[p.facing];
    const npc = this.map.npcs.find((n) => n.x === p.x + dx && n.y === p.y + dy);
    if (!npc) return;
    const node = findDialogue(npc.dialogue, this.state.flags);
    if (!node || node.lines.length === 0) return;
    const opposite: Record<Direction, Direction> = { up: "down", down: "up", left: "right", right: "left" };
    npc.facing = opposite[p.facing];
    this.dialogue = { node, line: 0, chars: 0 };
    this.mode = "dialogue";
    playSfx("talk");
  }

  private updateDialogue(dt: number, actions: Action[]): void {
    const d = this.dialogue;
    if (!d) {
      this.mode = "playing";
      return;
    }
    const line = d.node.lines[d.line] ?? "";
    d.chars = Math.min(line.length, d.chars + (dt / 1000) * TEXT_SPEED_CPS);
    if (d.chars >= line.length) rememberLine(this.state.discovered, d.node.id, d.line);
    if (!actions.includes("confirm") && !actions.includes("cancel")) return;
    if (d.chars < line.length) {
      d.chars = line.length;
      rememberLine(this.state.discovered, d.node.id, d.line);
      return;
    }
    if (d.line < d.node.lines.length - 1) {
      d.line++;
      d.chars = 0;
      return;
    }
    for (const f of d.node.sets ?? []) setFlag(this.state.flags, f);
    this.dialogue = null;
    this.mode = "playing";
  }

  snapshot(): UiSnapshot {
    const d = this.dialogue;
    const line = d ? (d.node.lines[d.line] ?? "") : "";
    const chars = d ? Math.floor(d.chars) : 0;
    return {
      mode: this.mode,
      paletteName: this.paletteName,
      text: line.slice(0, chars),
      textDone: chars >= line.length,
      hasMore: d ? d.line < d.node.lines.length - 1 : false,
      discovered: [...this.state.discovered],
    };
  }

  private emit(): void {
    const stateKey = JSON.stringify(this.state);
    if (stateKey !== this.savedKey && this.mode !== "title") {
      this.savedKey = stateKey;
      this.persist();
    }
    const s = this.snapshot();
    const key = JSON.stringify(s);
    if (key === this.lastSnapKey) return;
    this.lastSnapKey = key;
    for (const l of this.listeners) l(s);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const pal = getPalette(this.paletteName);
    if (this.mode === "title" || (this.mode === "menu" && this.resumeMode === "title")) return renderTitle(ctx, pal);
    const p = this.state.player;
    let px = p.x * TILE_SIZE, py = p.y * TILE_SIZE;
    if (this.move) {
      const t = this.move.t;
      px = (this.move.fromX + (p.x - this.move.fromX) * t) * TILE_SIZE;
      py = (this.move.fromY + (p.y - this.move.fromY) * t) * TILE_SIZE;
    }
    renderWorld(ctx, { map: this.map, pal, playerPx: px, playerPy: py, facing: p.facing, time });
  }

  /** Starts the animation loop; returns a stop function. */
  start(ctx: CanvasRenderingContext2D): () => void {
    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      this.update(dt);
      this.render(ctx, now);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }
}

import { AFTER_CUTSCENE_MAP_ID, VOLUME_STEP, DREAM_FADE_MS, DUSK_DURATION_MS, MOVE_DURATION_MS, TEXT_SPEED_CPS, TILE_SIZE, TIME_FADE_MS } from "./config";
import { dialogueSet, findDialogue, resolveGoto } from "./dialogue";
import { meetsRequirements, setFlag } from "./flags";
import { Input } from "./input";
import { getMap, interactableAt, isBlocked, mapIds, npcCovers, npcNow, pickVariant, regionIds } from "./maps";
import { getPalette, PALETTE_NAMES, resolvePalette, type PaletteName } from "./palette";
import { renderAvatarSelect, renderDream, renderTitle, renderWorld } from "./render";
import { clearSave, createInitialState, load, save } from "./state";
import { audio, musicDirector, playSfx } from "./audio";
import voices from "../content/voices.json";
import { rememberLine } from "./journal";
import { cityMap, dreams, fragments, items, notesFor, showables, type Showable } from "./collection";
import uiCopy from "../content/ui.json";
import type { Action, Avatar, DialogueChoice, DialogueNode, Direction, Dream, Settings, GameMode, GameState, Gives, TimeOfDay } from "./types";

const DELTA: Record<Direction, [number, number]> = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};
const OPPOSITE: Record<Direction, Direction> = { up: "down", down: "up", left: "right", right: "left" };
const NEXT_TIME: Record<TimeOfDay, TimeOfDay> = { day: "dusk", dusk: "night", night: "day" };
const AVATARS: Avatar[] = ["a", "b"];
const speakerPitch: Record<string, number> = voices.speakers;

function isPreGame(mode: GameMode): boolean {
  return mode === "title" || mode === "avatar" || mode === "cutscene";
}

/** A choice that does nothing but end the conversation. */
function isLeave(c: DialogueChoice): boolean {
  return !c.show && !c.goto && !c.lines?.length && !c.sets?.length && !c.gives;
}

/** What the React UI needs to draw overlays. */
export interface UiSnapshot {
  mode: GameMode;
  paletteName: PaletteName;
  text: string;
  textDone: boolean;
  hasMore: boolean;
  speaker: string;
  /** Narrated lines: italics, no speaker name. */
  silent: boolean;
  /** Title item ids, avatar ids, choice labels or Show picker labels, by mode. */
  options: string[];
  cursor: number;
  avatar: Avatar | null;
  time: TimeOfDay;
  discovered: string[];
}

/** Lines being typed out, and what happens once they have been read. */
interface LineRun {
  lines: string[];
  line: number;
  chars: number;
  speaker: string;
  silent: boolean;
  /** Set for a dialogue node's own lines, which the journal remembers. */
  nodeId: string | null;
  then: () => void;
}

/** One conversation with an NPC or an interactable, from first line to last. */
interface Talk {
  /** Dialogue key the conversation belongs to ("" for interactables). */
  set: string;
  node: DialogueNode | null;
  gotFragment: boolean;
  action: string | null;
}

/** A dream being played: each vignette fades in, waits to be read, and fades out. */
interface DreamRun {
  dream: Dream;
  index: number;
  chars: number;
  phase: "in" | "show" | "out";
  /** 0 to 1 progress through the current fade. */
  t: number;
  /** Replays from the notebook give nothing new. */
  replay: boolean;
}

export class Engine {
  readonly input = new Input();
  state: GameState = createInitialState();
  mode: GameMode = "title";
  private move: { fromX: number; fromY: number; t: number } | null = null;
  private run: LineRun | null = null;
  private talk: Talk | null = null;
  private dreaming: DreamRun | null = null;
  private choices: DialogueChoice[] = [];
  private showItems: Showable[] = [];
  private cursor = 0;
  private fade: { t: number; from: TimeOfDay } | null = null;
  private npcFacing: Record<string, Direction> = {};
  private hasSave = false;
  private paletteOverride: PaletteName | null = null;
  private listeners = new Set<(s: UiSnapshot) => void>();
  private lastSnapKey = "";
  private savedKey = "";
  private resumeMode: GameMode = "playing";
  private menuActionHandler: ((action: Action) => boolean) | null = null;
  private titleMotion = true;

  /** Decorative motion only; never changes progress or the opening still. */
  setTitleMotion(enabled: boolean): void {
    this.titleMotion = enabled;
  }

  /** The React menu consumes navigation while the engine remains paused. */
  setMenuActionHandler(handler: ((action: Action) => boolean) | null): void {
    this.menuActionHandler = handler;
  }

  restore(): void {
    const saved = load();
    if (saved) {
      this.state = saved;
      this.hasSave = true;
      this.applySettings();
      if (this.mode === "title") this.cursor = this.titleOptions().indexOf("continue");
    }
    this.emit();
  }

  private applySettings(): void {
    const { musicVolume, sfxVolume, muted } = this.state.settings;
    audio.setMusicVolume(musicVolume);
    audio.setSfxVolume(sfxVolume);
    audio.setMuted(muted);
  }

  /** From the Sound menu. Volumes snap to steps of 20%. */
  updateSettings(patch: Partial<Settings>): void {
    const snap = (v: number) => Math.min(1, Math.max(0, Math.round(v / VOLUME_STEP) * VOLUME_STEP));
    const next = { ...this.state.settings, ...patch };
    this.state.settings = { musicVolume: snap(next.musicVolume), sfxVolume: snap(next.sfxVolume), muted: next.muted };
    this.applySettings();
    this.emit();
  }

  persist(): void {
    save(this.state);
    this.hasSave = true;
  }

  toggleMenu(): void {
    if (this.mode === "menu") this.mode = this.resumeMode;
    // The menu never opens during dialogue, dreams or transitions.
    else if (this.mode !== "title" && (this.mode !== "playing" || this.fade)) return;
    else {
      this.resumeMode = this.mode;
      this.mode = "menu";
    }
    this.emit();
  }

  constructor() {
    this.input.onDevKey("KeyP", () => this.cyclePalette());
    this.input.onDevKey("KeyT", () => this.cycleTime());
  }

  get map() {
    return getMap(this.state.mapId);
  }

  /** True while the player is between two tiles. */
  get isMoving(): boolean {
    return this.move !== null;
  }

  /** True during a fade between times of day or places. */
  get isFading(): boolean {
    return this.fade !== null;
  }

  /** The mode being shown: the one underneath while the menu is open. */
  private get liveMode(): GameMode {
    return this.mode === "menu" ? this.resumeMode : this.mode;
  }

  /** During the first half of a fade the old time of day is still on screen. */
  private get shownTime(): TimeOfDay {
    return this.fade && this.fade.t < 0.5 ? this.fade.from : this.state.time;
  }

  get paletteName(): PaletteName {
    return this.paletteOverride ?? resolvePalette(this.map.palette, this.shownTime);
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

  /** Dev: step the time of day. */
  cycleTime(): void {
    this.setTime(NEXT_TIME[this.state.time]);
    this.emit();
  }

  // ---- Title, avatar and cutscene ----

  private titleOptions(): string[] {
    return this.hasSave ? ["begin", "continue"] : ["begin"];
  }

  chooseTitle(index: number): void {
    if (this.mode !== "title") return;
    const id = this.titleOptions()[index];
    if (id === "continue") {
      this.mode = "playing";
      this.reveal();
    } else if (id === "begin") {
      this.mode = "avatar";
      this.cursor = 0;
    }
    this.emit();
  }

  /** A new game starts here; any earlier save is replaced once play begins. */
  pickAvatar(avatar: Avatar): void {
    if (this.mode !== "avatar") return;
    this.state = { ...createInitialState(), avatar, settings: this.state.settings };
    this.fade = null;
    this.mode = "cutscene";
    playSfx("gateClose");
    this.emit();
  }

  completeCutscene(): void {
    if (this.mode !== "cutscene") return;
    const map = getMap(AFTER_CUTSCENE_MAP_ID);
    this.placeAt(map.id, map.spawn.x, map.spawn.y, map.spawn.facing);
    setFlag(this.state.flags, "chapter_started");
    this.mode = "playing";
    this.emit();
  }

  private moveCursor(actions: Action[], count: number): void {
    if (count === 0) return;
    for (const a of actions) {
      if (a === "up" || a === "left") this.cursor = (this.cursor + count - 1) % count;
      else if (a === "down" || a === "right") this.cursor = (this.cursor + 1) % count;
      else continue;
      playSfx("menuMove");
    }
  }

  // ---- Frame update ----

  update(dt: number): void {
    const actions = this.input.consume();
    if (actions.includes("select")) {
      this.toggleMenu();
      return;
    }
    if (this.mode === "menu") {
      let cancelHandled = false;
      for (const action of actions) {
        playSfx(action === "confirm" ? "menuSelect" : action === "cancel" ? "menuBack" : "menuMove");
        const handled = this.menuActionHandler?.(action) ?? false;
        if (action === "cancel" && handled) cancelHandled = true;
      }
      if (actions.includes("cancel") && !cancelHandled) this.toggleMenu();
      return;
    }
    if (this.fade) {
      this.fade.t += dt / TIME_FADE_MS;
      if (this.fade.t >= 1) this.fade = null;
    }
    const confirm = actions.includes("confirm");
    const cancel = actions.includes("cancel");
    if (this.mode === "title" || this.mode === "avatar" || this.mode === "choice" || this.mode === "show") {
      if (confirm) playSfx("menuSelect");
      else if (cancel) playSfx("menuBack");
    }
    if (this.mode === "title") {
      this.moveCursor(actions, this.titleOptions().length);
      if (confirm) this.chooseTitle(this.cursor);
    } else if (this.mode === "avatar") {
      this.moveCursor(actions, AVATARS.length);
      if (confirm) this.pickAvatar(AVATARS[this.cursor] ?? "a");
      else if (cancel) {
        this.mode = "title";
        this.cursor = 0;
      }
    } else if (this.mode === "cutscene") {
      if (confirm || cancel) this.completeCutscene();
    } else if (this.mode === "dream") this.updateDream(dt, confirm || cancel);
    else if (this.mode === "ending") {
      if (confirm) this.returnToTitle();
    } else if (this.mode === "playing") this.updatePlaying(dt, actions);
    else if (this.mode === "dialogue") this.updateDialogue(dt, actions);
    else if (this.mode === "choice") {
      this.moveCursor(actions, this.choices.length);
      if (confirm) this.chooseOption(this.cursor);
      else if (cancel) this.finishTalk();
    } else if (this.mode === "show") {
      this.moveCursor(actions, this.showItems.length);
      if (confirm) this.chooseShow(this.cursor);
      else if (cancel) this.cancelShow();
    }
    this.emit();
  }

  private updatePlaying(dt: number, actions: Action[]): void {
    const p = this.state.player;
    // Dusk only runs down while the player is free to walk.
    if (this.state.time === "dusk") {
      this.state.duskMs += dt;
      if (this.state.duskMs >= DUSK_DURATION_MS) this.setTime("night");
    }
    if (this.move) {
      this.move.t += dt / MOVE_DURATION_MS;
      if (this.move.t >= 1) {
        this.move = null;
        this.checkExit();
      } else return;
    }
    if (actions.includes("confirm")) {
      this.tryInteract();
      return;
    }
    const tapped = actions.filter((a): a is Direction => a in DELTA).pop();
    const dir = this.input.heldDirection() ?? tapped;
    if (!dir) return;
    p.facing = dir;
    const [dx, dy] = DELTA[dir];
    if (!isBlocked(this.map, p.x + dx, p.y + dy, this.state)) {
      this.move = { fromX: p.x, fromY: p.y, t: 0 };
      playSfx("step");
      p.x += dx;
      p.y += dy;
    }
  }

  // ---- Maps, regions and time ----

  private reveal(): void {
    const region = this.map.region;
    if (region && !this.state.revealedRegions.includes(region)) this.state.revealedRegions.push(region);
  }

  private placeAt(mapId: string, x: number, y: number, facing?: Direction): void {
    const p = this.state.player;
    this.state.mapId = mapId;
    this.paletteOverride = null;
    this.npcFacing = {};
    this.move = null;
    p.x = x;
    p.y = y;
    if (facing) p.facing = facing;
    this.reveal();
  }

  private checkExit(): void {
    const p = this.state.player;
    const exit = this.map.exits.find((e) => e.x === p.x && e.y === p.y);
    if (exit) {
      this.placeAt(exit.toMap, exit.toX, exit.toY, exit.facing);
      return;
    }
    for (const t of this.map.triggers) {
      if (p.x < t.x || p.x >= t.x + t.w || p.y < t.y || p.y >= t.y + t.h) continue;
      if (!meetsRequirements(this.state, t.requires)) continue;
      for (const f of t.sets ?? []) setFlag(this.state.flags, f);
      if (t.ending) this.mode = "ending";
    }
  }

  returnToTitle(): void {
    if (this.mode !== "ending") return;
    this.persist();
    this.mode = "title";
    this.cursor = this.titleOptions().indexOf("continue");
    this.emit();
  }

  private setTime(next: TimeOfDay, fade = true): void {
    if (next === this.state.time) return;
    this.fade = fade ? { t: 0, from: this.state.time } : null;
    this.state.time = next;
    this.state.duskMs = 0;
    this.npcFacing = {};
    this.paletteOverride = null;
  }

  /** Day → dusk → night, and resting at night returns to day. */
  rest(): void {
    this.setTime(NEXT_TIME[this.state.time]);
    playSfx("rest");
    playSfx("bell");
  }

  // ---- Conversations ----

  private tryInteract(): void {
    const p = this.state.player;
    const [dx, dy] = DELTA[p.facing];
    const fx = p.x + dx, fy = p.y + dy;
    const time = this.state.time;
    // An NPC in front of the player comes first, then an interactable.
    const npc = this.map.npcs.find((n) => npcCovers(n, time, fx, fy));
    if (npc) {
      const set = npcNow(npc, time).dialogue;
      const node = findDialogue(set, this.state);
      if (!node) return;
      if (!npc.fixed) this.npcFacing[npc.id] = OPPOSITE[p.facing];
      this.talk = { set, node, gotFragment: false, action: null };
      playSfx("talk");
      this.startNode(node);
      return;
    }
    const thing = interactableAt(this.map, fx, fy);
    const variant = thing && pickVariant(thing, this.state);
    if (!variant) return;
    this.talk = { set: "", node: null, gotFragment: false, action: variant.action ?? null };
    // A variant runs like a dialogue node, but the journal never records its lines.
    this.startNode({ id: thing.id, lines: variant.lines, sets: variant.sets, gives: variant.gives, choices: variant.choices, show: variant.show }, false);
  }

  private say(lines: string[], who: { speaker?: string | undefined; silent?: boolean | undefined; nodeId?: string }, then: () => void): void {
    if (lines.length === 0) {
      then();
      return;
    }
    const silent = who.silent ?? false;
    this.run = { lines, line: 0, chars: 0, speaker: silent ? "" : (who.speaker ?? ""), silent, nodeId: who.nodeId ?? null, then };
    this.mode = "dialogue";
  }

  private startNode(node: DialogueNode, remember = true): void {
    if (this.talk) this.talk.node = node;
    this.say(node.lines, { speaker: node.speaker, silent: node.silent, ...(remember ? { nodeId: node.id } : {}) }, () => {
      this.apply(node.sets, node.gives);
      const next = node.goto ? resolveGoto(node.goto, this.state) : undefined;
      if (next && next !== node) this.startNode(next);
      else this.openChoices(node);
    });
  }

  /** Sets flags and hands over fragments and items, each id once only. */
  private apply(sets: string[] | undefined, gives: Gives | undefined): void {
    for (const f of sets ?? []) setFlag(this.state.flags, f);
    for (const id of gives?.fragments ?? []) {
      if (this.state.fragments.includes(id)) continue;
      this.state.fragments.push(id);
      if (this.talk) this.talk.gotFragment = true;
      playSfx("clueAdded");
    }
    for (const id of gives?.items ?? []) {
      if (this.state.inventory.includes(id)) continue;
      this.state.inventory.push(id);
      playSfx("itemFound");
    }
  }

  private canShow(): Showable[] {
    return showables(this.state.fragments, this.state.inventory);
  }

  private openChoices(node: DialogueNode): void {
    // A Show choice is only offered when there is something to show.
    const list = (node.choices ?? []).filter(
      (c) => meetsRequirements(this.state, c.requires) && (!c.show || this.canShow().length > 0),
    );
    if (list.every(isLeave)) {
      this.finishTalk();
      return;
    }
    this.choices = list;
    this.cursor = 0;
    this.mode = "choice";
  }

  chooseOption(index: number): void {
    const choice = this.choices[index];
    const node = this.talk?.node;
    if (this.mode !== "choice" || !choice) return;
    if (choice.show) {
      this.apply(choice.sets, undefined);
      this.showItems = this.canShow();
      this.cursor = 0;
      this.mode = "show";
      this.emit();
      return;
    }
    this.say(choice.lines ?? [], { speaker: node?.speaker }, () => {
      this.apply(choice.sets, choice.gives);
      const next = choice.goto ? resolveGoto(choice.goto, this.state) : undefined;
      if (next) this.startNode(next);
      else this.finishTalk();
    });
    this.emit();
  }

  /** Looks the chosen id up in the current node's show.accepts, else the fallback. */
  chooseShow(index: number): void {
    const item = this.showItems[index];
    const talk = this.talk;
    const node = talk?.node;
    if (this.mode !== "show" || !item || !talk) return;
    const accepted = node?.show?.accepts[item.id];
    const reply = accepted && meetsRequirements(this.state, accepted.requires) ? accepted : undefined;
    this.say(reply?.lines ?? node?.show?.fallback ?? [], { speaker: node?.speaker }, () => {
      if (reply) {
        this.apply(reply.sets, reply.gives);
        if (reply.action) talk.action = reply.action;
        // Whatever an object accepts ends the exchange with it.
        if (talk.set === "") {
          this.finishTalk();
          return;
        }
      }
      const followUp = dialogueSet(talk.set).find((n) => n.followUp && meetsRequirements(this.state, n.requires));
      if (followUp) this.startNode(followUp);
      else if (node) this.openChoices(node);
      else this.finishTalk();
    });
    this.emit();
  }

  cancelShow(): void {
    if (this.mode !== "show") return;
    const node = this.talk?.node;
    if (node) this.openChoices(node);
    else this.finishTalk();
    this.emit();
  }

  private finishTalk(): void {
    const talk = this.talk;
    if (talk?.gotFragment) {
      talk.gotFragment = false;
      this.say([uiCopy.notebookLine], { silent: true }, () => this.finishTalk());
      return;
    }
    this.talk = null;
    this.run = null;
    this.mode = "playing";
    const action = talk?.action;
    if (!action) return;
    if (action === "rest") this.rest();
    else if (action === "gate") playSfx("gateOpen");
    else if (action.startsWith("dream:")) this.startDream(action.slice(6), false);
  }

  // ---- Dreams ----

  /** Dreams are read only at night; a replay from the notebook may play at any time. */
  private startDream(id: string, replay: boolean): boolean {
    const dream = dreams.find((d) => d.id === id);
    if (!dream || (!replay && this.state.time !== "night")) return false;
    this.dreaming = { dream, index: 0, chars: 0, phase: "in", t: 0, replay };
    this.mode = "dream";
    playSfx("dreamStart");
    return true;
  }

  /** From the notebook: plays a dream already read. */
  replayDream(id: string): boolean {
    if (this.mode !== "menu" || this.resumeMode !== "playing" || !this.state.dreamsRead.includes(id)) return false;
    const started = this.startDream(id, true);
    this.emit();
    return started;
  }

  private updateDream(dt: number, advance: boolean): void {
    const d = this.dreaming;
    if (!d) {
      this.mode = "playing";
      return;
    }
    const text = d.dream.vignettes[d.index]?.text ?? "";
    if (d.phase === "show") {
      d.chars = Math.min(text.length, d.chars + (dt / 1000) * TEXT_SPEED_CPS);
      if (!advance) return;
      if (d.chars < text.length) d.chars = text.length;
      else {
        d.phase = "out";
        d.t = 0;
      }
      return;
    }
    d.t += dt / DREAM_FADE_MS;
    if (d.t < 1) return;
    d.t = 0;
    if (d.phase === "in") d.phase = "show";
    else if (d.index < d.dream.vignettes.length - 1) {
      d.index++;
      d.chars = 0;
      d.phase = "in";
    } else this.endDream(d);
  }

  /** The player wakes where they stood; a first reading leaves a fragment behind. */
  private endDream(d: DreamRun): void {
    this.dreaming = null;
    this.mode = "playing";
    this.fade = { t: 0.5, from: this.state.time };
    if (d.replay) return;
    if (!this.state.dreamsRead.includes(d.dream.id)) this.state.dreamsRead.push(d.dream.id);
    this.talk = { set: "", node: null, gotFragment: false, action: null };
    this.apply(undefined, { fragments: [d.dream.fragment] });
    this.finishTalk();
  }

  // ---- Map travel ----

  /** From the map screen: fades and places the player at a revealed region's entry. */
  travelTo(regionId: string): boolean {
    const region = cityMap.regions.find((r) => r.id === regionId);
    if (this.mode !== "menu" || this.resumeMode !== "playing") return false;
    if (!region || region.unknown || !region.mapId || !region.entry || !this.state.revealedRegions.includes(regionId)) return false;
    this.placeAt(region.mapId, region.entry.x, region.entry.y, region.entry.facing);
    this.mode = "playing";
    this.fade = { t: 0.5, from: this.state.time };
    this.emit();
    return true;
  }

  private updateDialogue(dt: number, actions: Action[]): void {
    const d = this.run;
    if (!d) {
      this.mode = "playing";
      return;
    }
    const line = d.lines[d.line] ?? "";
    const typed = Math.floor(d.chars);
    d.chars = Math.min(line.length, d.chars + (dt / 1000) * TEXT_SPEED_CPS);
    // One blip per character, pitched by who is speaking.
    if (Math.floor(d.chars) > typed && line[Math.floor(d.chars) - 1] !== " ") playSfx("textBlip", { pitch: speakerPitch[d.speaker] ?? voices.default });
    if (d.chars >= line.length && d.nodeId) rememberLine(this.state.discovered, d.nodeId, d.line);
    if (!actions.includes("confirm") && !actions.includes("cancel")) return;
    if (d.chars < line.length) {
      d.chars = line.length;
      if (d.nodeId) rememberLine(this.state.discovered, d.nodeId, d.line);
      return;
    }
    if (d.line < d.lines.length - 1) {
      d.line++;
      d.chars = 0;
      return;
    }
    this.run = null;
    d.then();
    if (!this.run && this.mode === "dialogue") this.mode = "playing";
  }

  // ---- Dev tools (debug panel) ----

  debugSetTime(time: TimeOfDay): void {
    this.setTime(time, false);
    this.emit();
  }

  debugSetFlag(name: string, value: boolean): void {
    if (!name) return;
    if (value) setFlag(this.state.flags, name);
    else delete this.state.flags[name];
    this.emit();
  }

  debugSetOwned(kind: "fragments" | "inventory", id: string, owned: boolean): void {
    if (!id) return;
    const list = this.state[kind];
    const at = list.indexOf(id);
    if (owned && at < 0) list.push(id);
    else if (!owned && at >= 0) list.splice(at, 1);
    this.emit();
  }

  debugAddAll(): void {
    for (const f of fragments) if (!this.state.fragments.includes(f.id)) this.state.fragments.push(f.id);
    for (const i of items) if (!this.state.inventory.includes(i.id)) this.state.inventory.push(i.id);
    this.emit();
  }

  /** Places the player on a map; falls back to the map's spawn when the tile is blocked. */
  teleport(mapId: string, x?: number, y?: number): boolean {
    if (!mapIds().includes(mapId)) return false;
    const map = getMap(mapId);
    const free = x !== undefined && y !== undefined && !isBlocked(map, x, y, this.state);
    this.talk = null;
    this.run = null;
    this.placeAt(mapId, free ? x : map.spawn.x, free ? y : map.spawn.y, free ? undefined : map.spawn.facing);
    this.mode = "playing";
    this.emit();
    return true;
  }

  revealAllRegions(): void {
    for (const r of regionIds()) if (!this.state.revealedRegions.includes(r)) this.state.revealedRegions.push(r);
    this.emit();
  }

  resetSave(): void {
    clearSave();
    this.state = createInitialState();
    this.applySettings();
    this.savedKey = "";
    this.hasSave = false;
    this.talk = null;
    this.run = null;
    this.dreaming = null;
    this.move = null;
    this.fade = null;
    this.cursor = 0;
    this.mode = "title";
    this.emit();
  }

  // ---- Snapshot and rendering ----

  snapshot(): UiSnapshot {
    const d = this.run;
    const live = this.liveMode;
    const dream = live === "dream" ? this.dreaming : null;
    const line = dream ? (dream.phase === "show" ? (dream.dream.vignettes[dream.index]?.text ?? "") : "") : d ? (d.lines[d.line] ?? "") : "";
    const chars = dream ? Math.floor(dream.chars) : d ? Math.floor(d.chars) : 0;
    const options =
      live === "title" ? this.titleOptions()
      : live === "avatar" ? [...AVATARS]
      : live === "choice" ? this.choices.map((c) => c.label)
      : live === "show" ? this.showItems.map((s) => s.label)
      : [];
    return {
      mode: this.mode,
      // Dreams are always drawn in the night palette.
      paletteName: dream ? "night" : this.paletteName,
      text: line.slice(0, chars),
      textDone: chars >= line.length,
      hasMore: dream ? dream.index < dream.dream.vignettes.length - 1 : d ? d.line < d.lines.length - 1 : false,
      speaker: d?.speaker ?? "",
      silent: d?.silent ?? false,
      options,
      cursor: this.cursor,
      avatar: this.state.avatar,
      time: this.state.time,
      discovered: [...this.state.discovered],
    };
  }

  private emit(): void {
    this.state.notes = notesFor(this.state.flags);
    // Dusk's running clock is saved once a second, not every frame.
    const stateKey = JSON.stringify({ ...this.state, duskMs: Math.floor(this.state.duskMs / 1000) });
    if (stateKey !== this.savedKey && !isPreGame(this.liveMode)) {
      this.savedKey = stateKey;
      this.persist();
    }
    musicDirector.sync({ mode: this.liveMode, time: this.state.time, interior: this.map.palette === "interior" });
    const s = this.snapshot();
    const key = JSON.stringify(s);
    if (key === this.lastSnapKey) return;
    this.lastSnapKey = key;
    for (const l of this.listeners) l(s);
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    const pal = getPalette(this.paletteName);
    const live = this.liveMode;
    if (live === "title") return renderTitle(ctx, getPalette("night"), dreams.find((d) => d.id === "grindstone")?.vignettes[1]?.shapes ?? [], this.titleMotion ? time : 0, this.state.avatar ?? "a");
    if (live === "avatar") return renderAvatarSelect(ctx, pal, this.cursor);
    if (live === "cutscene") {
      const shapes = dreams.find((d) => d.id === "grindstone")?.vignettes[1]?.shapes ?? [];
      const outfit = this.state.avatar === "b" ? "traveller_pink" : "water_dark";
      return renderDream(ctx, getPalette("night"), shapes.map((shape) => shape.role === "water" ? { ...shape, role: outfit } : shape), 0);
    }
    if (live === "dream" && this.dreaming) {
      const d = this.dreaming;
      const alpha = d.phase === "in" ? 1 - d.t : d.phase === "out" ? d.t : 0;
      return renderDream(ctx, getPalette("night"), d.dream.vignettes[d.index]?.shapes ?? [], alpha);
    }
    const p = this.state.player;
    let px = p.x * TILE_SIZE, py = p.y * TILE_SIZE;
    if (this.move) {
      const t = this.move.t;
      px = (this.move.fromX + (p.x - this.move.fromX) * t) * TILE_SIZE;
      py = (this.move.fromY + (p.y - this.move.fromY) * t) * TILE_SIZE;
    }
    const clock = this.shownTime;
    const npcs = this.map.npcs.flatMap((n) => {
      const now = npcNow(n, clock);
      if (now.hidden) return [];
      return [{ x: now.x, y: now.y, w: n.size.w, h: n.size.h, facing: this.npcFacing[n.id] ?? now.facing, key: n.key ?? false, sprite: n.sprite ?? "" }];
    });
    renderWorld(ctx, {
      map: this.map, pal, playerPx: px, playerPy: py, facing: p.facing, avatar: this.state.avatar ?? "a",
      time, clock, npcs, gateOpen: this.state.flags["fence_open"] === true, fade: this.fade ? 1 - Math.abs(2 * this.fade.t - 1) : 0,
    });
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

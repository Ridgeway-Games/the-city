# The Chalk Path

A calm, combat-free exploration game in a Game Boy Color style. React + Vite, plain canvas,
160x144 internal resolution scaled by whole numbers.

## Folder structure

```
src/
  content/              Data only, no code
    palette.json        Colour palettes (day, dusk, interior) keyed by role names
    dialogue.json       Dialogue nodes per NPC dialogue id
    maps/*.json         One file per map; registered automatically by "id"
  game/                 Plain TypeScript, no React
    config.ts           Resolution, tile size, move speed, text speed
    types.ts            GameState, MapDef, DialogueNode, modes, actions
    engine.ts           Game loop, modes (title / playing / dialogue), movement, talking
    input.ts            Keyboard + touch -> actions (up, down, left, right, confirm, cancel)
    render.ts           Canvas drawing using palette roles only
    tiles.ts            Ground/object tile ids -> palette roles
    maps.ts             Map registry and collision
    dialogue.ts         Picks a dialogue node by flags
    flags.ts            Flag get/set and requirement checks
    state.ts            Validated localStorage autosaves and restore
    palette.ts          Palette access
    audio.ts            Empty playSfx / playMusic
  components/game/      React: canvas, overlays (title, dialogue box), touch controls
  routes/index.tsx      Page that mounts the game
```

Controls: arrows/WASD move, Z/Space/Enter confirm, X/Esc cancel. **P** cycles palettes (dev).

Colours: never hard-code hex values. Use role names (`ink`, `paper`, `chalk`, `accent`, ...).
`accent` is reserved for doors, clue objects and key characters.

## Add a map

1. Create `src/content/maps/<id>.json` with `id`, `name`, `palette` ("day" | "dusk" | "interior",
   defaults to "day"), `width`, `height`, `spawn`, and three equal-size layers:
   - `ground`: tile ids from `GROUND` in `src/game/tiles.ts`
   - `objects`: tile ids from `OBJECT` (0 = empty)
   - `collision`: 1 = blocked, 0 = walkable
2. Add `npcs` and `exits` arrays (can be empty).
3. Link it from another map with an exit:
   `{ "x": 9, "y": 0, "toMap": "<id>", "toX": 5, "toY": 8, "facing": "up" }`.
   Stepping onto the exit tile moves the player.

## Add an NPC

Add to the map's `npcs`:
```json
{ "id": "miller", "x": 6, "y": 12, "facing": "left", "dialogue": "miller", "key": false }
```
`key: true` draws them in the accent colour. NPC tiles block movement automatically.

## Add a dialogue node

In `dialogue.json`, under the NPC's dialogue id, add a node:
```json
{ "id": "miller_after_keeper", "requires": ["met_keeper"], "sets": ["met_miller"],
  "lines": ["The keeper sent you?"] }
```
The first node in the list whose `requires` all hold is used. Prefix a flag with `!` to require
it to be unset. `sets` flags are set when the last line closes.

## Add a game mode (e.g. journal)

Add it to `GameMode` in `types.ts`, handle it in `Engine.update`, and render its overlay in
`GameScreen.tsx` from the UI snapshot.

## Journal and local saves

Select (or Shift) opens Journal, Hint and Resume. Journal entries and ordered hints live in
`src/content/journal.json`; each `requires` list uses revealed line IDs (`node_id:line_index`).
All game content is static JSON. No AI, backend calls, database or accounts are used.
Position, flags and discovered dialogue autosave in this browser’s localStorage and restore
on reload. Clearing browser storage clears progress; saves do not sync between devices.

## Case colour

Select → Choose Case Colour offers Classic, Midnight and Custom, in that order. Classic is the default.
Arrow keys or the D-pad move through
the options and preview them live; Z/Space/Enter applies a choice, while X/Esc or Back restores the
last applied colour. Midnight leaves the previous plain dark screen with no casing colour. Custom has Body,
Bezel and Buttons / Accent swatches, plus "Use this case colour" and "Reset to default" options.
For Classic and Custom the casing fills the whole screen, so its colour reaches the edges.

Case definitions and labels live in `src/content/frames.json`; all case colours live beside the
canvas palettes in `src/content/palette.json`. `src/lib/frame.ts` validates the separate display
preference in localStorage and produces CSS variables. It never changes game progress or the
canvas’s 16 palette roles.

## Chapter 1 foundations

- **Title**: the working title is the `GAME_TITLE` constant in `src/game/config.ts`; the title screen, menu and page metadata read it.
- **State**: `GameState` also holds `time`, `duskMs`, `avatar`, `fragments`, `dreamsRead`, `inventory`, `revealedRegions` and `notes`. Each has a Zod default in `state.ts`, so older saves load.
- **Requirements** (`flags.ts`): `flag`, `time:day|dusk|night`, `has:<fragmentId>`, `item:<itemId>`, `dreamed:<dreamId>`, `n>=3:a|b|c`; prefix any with `!`.
- **Time of day**: `engine.rest()` steps day → dusk → night → day. Dusk becomes night after `DUSK_DURATION_MS` of free walking. `resolvePalette` picks the palette.
- **Maps** (`schema.ts`): optional `region`, `interactables` (`id, x, y, w, h, solid, variants[{ requires, lines, sets, gives, action }]`, top-left anchored) and per-NPC `size` (bottom-left anchored) and `schedule` (`day`/`dusk`/`night` overrides of `x, y, facing, dialogue, hidden`).
- **Dialogue**: nodes may add `speaker`, `silent`, `gives`, `choices` (`label, requires, sets, lines, gives, goto, show`), `show` (`accepts`, `fallback`) and `followUp`.
- **Fragments and items**: `src/content/fragments.json` and `src/content/items.json`.
- **Opening cutscene**: `src/components/game/OpeningCutscene.tsx` takes `{ avatar, onComplete }` and can be replaced wholesale.
- **Debug panel** (preview only): the DEV button or the `` ` `` key. `P` cycles palettes, `T` cycles the time of day. The `test_room` map exercises every feature above.

## Chapter 1 world, dreams, menus and sound

- **Maps**: `gate_yard.json` and `gatehouse.json`. Their tile layers are generated by `bun scripts/build-maps.ts`; NPCs, interactables, exits and triggers are edited in the JSON and left untouched by the script. Scenery ids are in `tiles.ts`, drawn in `scenery.ts`; townsfolk silhouettes are in `sprites.ts` (an NPC's `sprite` field).
- **Schema extras**: dialogue nodes may `goto` another node; Show replies may have `requires` and an `action`; interactable variants may have `choices` and `show`; an interactable's `openWhen` makes it walkable; map `triggers` set flags when stepped on (`ending: true` shows the end card); `fixed` NPCs never turn.
- **Dreams**: `src/content/dreams.json` (four vignettes of `rect`, `circle`, `line` and `pixel` shapes in night-palette roles). An interactable variant with `action: "dream:<id>"` plays one at night.
- **Notebook**: fragments from `fragments.json`, dreams, and notes from `notes.json` (shown once their flag is set). Hints for the chapter are `chapterHints` in `journal.json`.
- **Map**: `src/content/city_map.json` (wall outline, seven region slots). `CityMapMenu.tsx` is a placeholder drawing over that data.
- **Sound**: `src/game/audio/` holds the sequencer (`track.ts`), the four Game Boy voices (`synth.ts`), the effects (`sfx.ts`), the scheduler (`system.ts`) and the rules for which track plays (`director.ts`); `src/game/audio.ts` is the facade. Tracks are JSON in `src/content/music/`; dialogue blip pitches are in `src/content/voices.json`. Volumes live in the save under `settings`.

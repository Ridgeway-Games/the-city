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

Select → Choose Case Colour offers Default, Classic and Custom. Arrow keys or the D-pad move through
the options and preview them live; Z/Space/Enter applies a choice, while X/Esc or Back restores the
last applied colour. Default leaves the plain dark screen with no casing colour. Custom has Body,
Bezel and Buttons / Accent swatches, plus "Use this case colour" and "Reset to default" options.
For Classic and Custom the casing fills the whole screen, so its colour reaches the edges.

Case definitions and labels live in `src/content/frames.json`; all case colours live beside the
canvas palettes in `src/content/palette.json`. `src/lib/frame.ts` validates the separate display
preference in localStorage and produces CSS variables. It never changes game progress or the
canvas’s 16 palette roles.

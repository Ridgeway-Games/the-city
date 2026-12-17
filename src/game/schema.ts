import { z } from "zod";

/** Zod schemas for the JSON content in src/content. Types are inferred from them. */
const direction = z.enum(["up", "down", "left", "right"]);
const ids = z.array(z.string());

const gives = z.object({ fragments: ids.optional(), items: ids.optional() });
const action = z.string().regex(/^(rest|gate|dream:[\w-]+)$/);
/** A Show reply. When its requires fail, the fallback is used instead. */
const reply = z.object({ requires: ids.optional(), lines: z.array(z.string()), sets: ids.optional(), gives: gives.optional(), action: action.optional() });
const show = z.object({ accepts: z.record(z.string(), reply), fallback: z.array(z.string()) });

const choice = z.object({
  label: z.string(),
  requires: ids.optional(),
  sets: ids.optional(),
  lines: z.array(z.string()).optional(),
  gives: gives.optional(),
  /** Jump to another node id once the lines have been read. */
  goto: z.string().optional(),
  /** Opens the Show picker. */
  show: z.boolean().optional(),
});

export const dialogueNodeSchema = z.object({
  id: z.string(),
  /** See flags.ts for the requirement tokens. */
  requires: ids.optional(),
  /** Flags set when the node's lines finish. */
  sets: ids.optional(),
  lines: z.array(z.string()).default([]),
  speaker: z.string().optional(),
  /** Lines shown in italics with no speaker name. */
  silent: z.boolean().optional(),
  gives: gives.optional(),
  choices: z.array(choice).optional(),
  show: show.optional(),
  /** After the lines, jump to this node (or the next one after it whose requires pass). */
  goto: z.string().optional(),
  /** Replays automatically after a Show reply once its requires pass. */
  followUp: z.boolean().optional(),
});
export const dialogueSchema = z.record(z.string(), z.array(dialogueNodeSchema));

const variant = z.object({
  requires: ids.optional(),
  lines: z.array(z.string()).default([]),
  sets: ids.optional(),
  gives: gives.optional(),
  action: action.optional(),
  choices: z.array(choice).optional(),
  show: show.optional(),
});

const interactable = z.object({
  id: z.string(),
  x: z.number().int(),
  y: z.number().int(),
  w: z.number().int().min(1).default(1),
  h: z.number().int().min(1).default(1),
  solid: z.boolean().default(true),
  /** Requirements that, once met, let the player walk through a solid interactable. */
  openWhen: ids.optional(),
  variants: z.array(variant).min(1),
});

const scheduleEntry = z.object({
  x: z.number().int().optional(),
  y: z.number().int().optional(),
  facing: direction.optional(),
  dialogue: z.string().optional(),
  hidden: z.boolean().optional(),
});

const npc = z.object({
  id: z.string(),
  x: z.number().int(),
  y: z.number().int(),
  facing: direction,
  dialogue: z.string(),
  /** Key characters are drawn with the accent colour. */
  key: z.boolean().optional(),
  /** Which silhouette to draw (see sprites.ts). */
  sprite: z.string().optional(),
  /** Never turns to face the player. */
  fixed: z.boolean().optional(),
  /** Size in tiles, anchored on the bottom-left tile. */
  size: z.object({ w: z.number().int().min(1), h: z.number().int().min(1) }).default({ w: 1, h: 1 }),
  /** Per time of day; anything missing falls back to the base fields. */
  schedule: z.object({ day: scheduleEntry.optional(), dusk: scheduleEntry.optional(), night: scheduleEntry.optional() }).default({}),
});

const exit = z.object({
  x: z.number().int(),
  y: z.number().int(),
  toMap: z.string(),
  toX: z.number().int(),
  toY: z.number().int(),
  facing: direction.optional(),
});

/** Walking onto the area sets flags; "ending" shows the chapter end card. */
const trigger = z.object({
  x: z.number().int(),
  y: z.number().int(),
  w: z.number().int().min(1).default(1),
  h: z.number().int().min(1).default(1),
  requires: ids.optional(),
  sets: ids.optional(),
  ending: z.boolean().optional(),
});

const grid = z.array(z.array(z.number().int()));

export const mapSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    /** "interior" marks an indoor map; anything else follows the time of day. */
    palette: z.enum(["day", "dusk", "interior"]).optional(),
    /** The map-screen region this map belongs to. */
    region: z.string().optional(),
    width: z.number().int().min(1),
    height: z.number().int().min(1),
    spawn: z.object({ x: z.number().int(), y: z.number().int(), facing: direction }),
    ground: grid,
    objects: grid,
    collision: grid,
    npcs: z.array(npc).default([]),
    exits: z.array(exit).default([]),
    interactables: z.array(interactable).default([]),
    triggers: z.array(trigger).default([]),
  })
  .refine((m) => [m.ground, m.objects, m.collision].every((g) => g.length === m.height && g.every((r) => r.length === m.width)), {
    message: "Every layer must match the map's width and height",
  });

export const fragmentsSchema = z.array(
  z.object({ id: z.string(), phrase: z.string(), source: z.string(), time: z.enum(["day", "dusk", "night"]), dev: z.boolean().optional() }),
);
export const itemsSchema = z.array(z.object({ id: z.string(), name: z.string(), description: z.string(), dev: z.boolean().optional() }));

const role = z.enum([
  "ink", "shadow", "stone", "chalk", "paper", "grass_dark", "grass_mid", "grass_light", "field",
  "earth_dark", "earth_mid", "clay", "water_dark", "water", "sky", "accent", "traveller_pink",
]);
const n = z.number();
/** Dream shapes, in the 160 × 144 screen, coloured by night palette role. */
const shape = z.discriminatedUnion("type", [
  z.object({ type: z.literal("rect"), role, x: n, y: n, w: n, h: n }),
  z.object({ type: z.literal("circle"), role, x: n, y: n, r: n }),
  z.object({ type: z.literal("line"), role, x1: n, y1: n, x2: n, y2: n }),
  z.object({ type: z.literal("pixel"), role, x: n, y: n }),
]);
export const dreamsSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    /** The fragment given when the dream is first read. */
    fragment: z.string(),
    vignettes: z.array(z.object({ text: z.string(), shapes: z.array(shape) })).length(4),
  }),
);
export const notesSchema = z.array(z.object({ id: z.string(), flag: z.string(), requires: ids.optional(), text: z.string() }));

const point = z.tuple([n, n]);
export const cityMapSchema = z.object({
  /** Outline of the city wall. */
  wall: z.array(point).min(3),
  gate: z.object({ x: n, y: n }),
  /** Where the "Next" arrow sits once the east gate is open. */
  next: z.object({ x: n, y: n }),
  regions: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        points: z.array(point).min(3),
        mapId: z.string().optional(),
        entry: z.object({ x: z.number().int(), y: z.number().int(), facing: direction }).optional(),
        unknown: z.boolean(),
      }),
    )
    .refine((regions) => regions.every((r) => r.unknown || (r.mapId && r.entry)), { message: "A known region needs a mapId and an entry" }),
});
export const hintsSchema = z.array(z.object({ when: ids, text: z.string() }));

export type Dream = z.infer<typeof dreamsSchema>[number];
export type DreamShape = z.infer<typeof shape>;
export type CityRegion = z.infer<typeof cityMapSchema>["regions"][number];
export type DialogueNode = z.infer<typeof dialogueNodeSchema>;
export type DialogueChoice = z.infer<typeof choice>;
export type Gives = z.infer<typeof gives>;
export type MapDef = z.infer<typeof mapSchema>;
export type NpcDef = z.infer<typeof npc>;
export type ExitDef = z.infer<typeof exit>;
export type Interactable = z.infer<typeof interactable>;
export type InteractableVariant = z.infer<typeof variant>;

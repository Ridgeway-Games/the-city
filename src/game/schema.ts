import { z } from "zod";

/** Zod schemas for the JSON content in src/content. Types are inferred from them. */
const direction = z.enum(["up", "down", "left", "right"]);
const ids = z.array(z.string());

const gives = z.object({ fragments: ids.optional(), items: ids.optional() });
const reply = z.object({ lines: z.array(z.string()), sets: ids.optional(), gives: gives.optional() });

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
  show: z.object({ accepts: z.record(z.string(), reply), fallback: z.array(z.string()) }).optional(),
  /** Replays automatically after a Show reply once its requires pass. */
  followUp: z.boolean().optional(),
});
export const dialogueSchema = z.record(z.string(), z.array(dialogueNodeSchema));

const variant = z.object({
  requires: ids.optional(),
  lines: z.array(z.string()).default([]),
  sets: ids.optional(),
  gives: gives.optional(),
  action: z.string().regex(/^(rest|gate|dream:[\w-]+)$/).optional(),
});

const interactable = z.object({
  id: z.string(),
  x: z.number().int(),
  y: z.number().int(),
  w: z.number().int().min(1).default(1),
  h: z.number().int().min(1).default(1),
  solid: z.boolean().default(true),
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
  })
  .refine((m) => [m.ground, m.objects, m.collision].every((g) => g.length === m.height && g.every((r) => r.length === m.width)), {
    message: "Every layer must match the map's width and height",
  });

export const fragmentsSchema = z.array(
  z.object({ id: z.string(), phrase: z.string(), source: z.string(), time: z.enum(["day", "dusk", "night"]) }),
);
export const itemsSchema = z.array(z.object({ id: z.string(), name: z.string(), description: z.string() }));

export type DialogueNode = z.infer<typeof dialogueNodeSchema>;
export type DialogueChoice = z.infer<typeof choice>;
export type Gives = z.infer<typeof gives>;
export type MapDef = z.infer<typeof mapSchema>;
export type NpcDef = z.infer<typeof npc>;
export type ExitDef = z.infer<typeof exit>;
export type Interactable = z.infer<typeof interactable>;
export type InteractableVariant = z.infer<typeof variant>;

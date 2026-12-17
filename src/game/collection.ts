import fragmentData from "../content/fragments.json";
import itemData from "../content/items.json";
import dreamData from "../content/dreams.json";
import noteData from "../content/notes.json";
import cityMapData from "../content/city_map.json";
import { cityMapSchema, dreamsSchema, fragmentsSchema, itemsSchema, notesSchema } from "./schema";
import { meetsRequirements } from "./flags";

export const fragments = fragmentsSchema.parse(fragmentData);
export const items = itemsSchema.parse(itemData);

export const dreams = dreamsSchema.parse(dreamData);
export const notes = notesSchema.parse(noteData);
export const cityMap = cityMapSchema.parse(cityMapData);

/** The fragments and items of the story itself, without the dev entries. */
export const realFragments = fragments.filter((f) => !f.dev);
export const realItems = items.filter((i) => !i.dev);

/** Ids of the notes whose flag is set, in notes.json order. */
export function notesFor(flags: Record<string, boolean>): string[] {
  return notes.filter((note) => flags[note.flag] === true && meetsRequirements(flags, note.requires)).map((note) => note.id);
}

export interface Showable {
  id: string;
  label: string;
}

/** What the player can Show: fragments by phrase, then items by name. */
export function showables(fragmentIds: readonly string[], itemIds: readonly string[]): Showable[] {
  return [
    ...fragmentIds.map((id) => ({ id, label: fragments.find((f) => f.id === id)?.phrase ?? id })),
    ...itemIds.map((id) => ({ id, label: items.find((i) => i.id === id)?.name ?? id })),
  ];
}

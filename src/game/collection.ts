import fragmentData from "../content/fragments.json";
import itemData from "../content/items.json";
import { fragmentsSchema, itemsSchema } from "./schema";

export const fragments = fragmentsSchema.parse(fragmentData);
export const items = itemsSchema.parse(itemData);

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

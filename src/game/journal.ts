import { allDialogue } from "./dialogue";
import journal from "../content/journal.json";
import { meetsRequirements, type RequirementState } from "./flags";
import { hintsSchema } from "./schema";

export const dialogueLines = allDialogue().flatMap((node) =>
  node.lines.map((text, index) => ({ id: `${node.id}:${index}`, text })),
);

/** Only canonical, revealed dialogue is shown in the journal. */
export function revealedLines(ids: readonly string[]) {
  const known = new Set(ids);
  return dialogueLines.filter((line) => known.has(line.id));
}

export function rememberLine(ids: string[], nodeId: string, index: number): void {
  const id = `${nodeId}:${index}`;
  if (!ids.includes(id)) ids.push(id);
}
export function journalEntries(ids: readonly string[]): string[] {
  return journal.entries.filter((entry) => entry.requires.every((id) => ids.includes(id))).map((entry) => entry.text);
}

const chapterHints = hintsSchema.parse(journal.chapterHints);

/** Chapter hints follow the game state; the older village hints follow revealed dialogue. */
export function journalHint(ids: readonly string[], state?: RequirementState): string {
  const hint = state && chapterHints.find((h) => meetsRequirements(state, h.when));
  if (hint) return hint.text;
  return journal.hints.find((hint) => hint.requires.every((id) => ids.includes(id)))?.text ?? "";
}

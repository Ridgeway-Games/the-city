import dialogue from "../content/dialogue.json";
import journal from "../content/journal.json";

export const dialogueLines = Object.values(dialogue).flatMap((nodes) =>
  nodes.flatMap((node) => node.lines.map((text, index) => ({ id: `${node.id}:${index}`, text }))),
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

export function journalHint(ids: readonly string[]): string {
  return journal.hints.find((hint) => hint.requires.every((id) => ids.includes(id)))?.text ?? "";
}

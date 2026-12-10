import dialogue from "../content/dialogue.json";

export const dialogueLines = Object.values(dialogue).flatMap((nodes) =>
  nodes.flatMap((node) => node.lines.map((text, index) => ({ id: `${node.id}:${index}`, text }))),
);

/** Only canonical, revealed lines can be used as AI context. */
export function revealedLines(ids: readonly string[]) {
  const known = new Set(ids);
  return dialogueLines.filter((line) => known.has(line.id));
}

export function rememberLine(ids: string[], nodeId: string, index: number): void {
  const id = `${nodeId}:${index}`;
  if (!ids.includes(id)) ids.push(id);
}
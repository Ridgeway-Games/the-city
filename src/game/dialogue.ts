import dialogueData from "../content/dialogue.json";
import { meetsRequirements, type Flags } from "./flags";
import type { DialogueNode } from "./types";

const dialogue = dialogueData as Record<string, DialogueNode[]>;

/** First node (in file order) whose requirements are met. */
export function pickNode(
  nodes: DialogueNode[] | undefined,
  flags: Flags,
): DialogueNode | undefined {
  return nodes?.find((n) => meetsRequirements(flags, n.requires));
}

export function findDialogue(id: string, flags: Flags): DialogueNode | undefined {
  return pickNode(dialogue[id], flags);
}

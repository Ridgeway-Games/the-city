import dialogueData from "../content/dialogue.json";
import { meetsRequirements, type Flags, type RequirementState } from "./flags";
import { dialogueSchema } from "./schema";
import type { DialogueNode } from "./types";

const dialogue = dialogueSchema.parse(dialogueData);
const byId = new Map(Object.values(dialogue).flat().map((node) => [node.id, node]));

/** First node (in file order) whose requirements are met. */
export function pickNode(
  nodes: DialogueNode[] | undefined,
  state: Flags | RequirementState,
): DialogueNode | undefined {
  return nodes?.find((n) => meetsRequirements(state, n.requires));
}

export function findDialogue(id: string, state: Flags | RequirementState): DialogueNode | undefined {
  return pickNode(dialogue[id], state);
}

export function dialogueSet(id: string): DialogueNode[] {
  return dialogue[id] ?? [];
}

export function nodeById(id: string): DialogueNode | undefined {
  return byId.get(id);
}

/** Resolves a goto: the node itself, or the next one after it in its set whose requires pass. */
export function resolveGoto(id: string, state: RequirementState): DialogueNode | undefined {
  const target = byId.get(id);
  if (!target || meetsRequirements(state, target.requires)) return target;
  const set = Object.values(dialogue).find((nodes) => nodes.includes(target)) ?? [];
  return set.slice(set.indexOf(target) + 1).find((n) => meetsRequirements(state, n.requires));
}

export function allDialogue(): DialogueNode[] {
  return Object.values(dialogue).flat();
}

import { createServerFn } from "@tanstack/react-start";
import { streamResponse, GatewayError } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import copy from "@/content/journal.json";
import village from "@/content/maps/village.json";
import { dialogueLines, revealedLines } from "@/game/journal";

const requestSchema = z.object({
  kind: z.enum(["journal", "hint"]),
  ids: z.array(z.string().refine((id) => dialogueLines.some((line) => line.id === id))).max(dialogueLines.length),
});

/** Public game feature: accepts only a bounded set of canonical dialogue IDs, never prompts. */
export const getJournalThoughts = createServerFn({ method: "POST" })
  .inputValidator(requestSchema)
  .handler(async ({ data }) => {
    const lines = revealedLines(data.ids);
    if (data.kind === "journal" && lines.length === 0) return { text: copy.empty, failed: false };
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6.1-sol",
        instructions: data.kind === "journal" ? copy.journalPrompt : copy.hintPrompt,
        input: JSON.stringify({ revealedDialogue: lines.map((line) => line.text), map: { name: village.name, npcs: village.npcs, exits: village.exits } }),
      });
      let text = "";
      for await (const event of stream) {
        if (event.type === "response.output_text.delta") text += event.delta;
        if (event.type === "response.incomplete") throw new Error("Journal generation did not complete");
      }
      if (!text.trim()) throw new Error("Empty journal response");
      return { text: text.trim(), failed: false };
    } catch (error) {
      if (error instanceof GatewayError) console.error("Journal AI failure", error.code, error.ids);
      else console.error("Journal generation failed");
      return { text: copy.error, failed: true };
    }
  });
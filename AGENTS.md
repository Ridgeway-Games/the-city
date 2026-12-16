<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Game logic and state live in plain TS under src/game, never importing React; React only mounts the canvas and draws overlays from Engine snapshots. Why: the game is developed further elsewhere.
- Map, dialogue and palette data live only in src/content JSON; no hex colours or game text in code. Why: recolour by swapping palettes, edit content without code.
- Engine constants belong in src/game/config.ts. Why: one place to tune.
- Journal discovery and menu pausing belong to the plain TypeScript engine; React renders static JSON entries and hints. Why: unseen dialogue stays hidden and menus cannot advance gameplay.
- Game progress and discovered dialogue are validated and saved in localStorage, restored after hydration; no game server functions or online integrations. Why: the game runs locally without accounts or network services.
- Content JSON (maps, dialogue, fragments, items) is validated with the Zod schemas in src/game/schema.ts, and content types are inferred from them. Why: one definition of each content format.
- Dev-only tools (the debug panel) render only when import.meta.env.DEV is true. Why: they must never reach the published game.
- All sound is synthesised with the Web Audio API in src/game/audio (no audio files or libraries); game code calls only the facade in src/game/audio.ts. Why: the game stays self-contained and offline.
- Tile layers of the Chapter 1 maps come from scripts/build-maps.ts; hand-edit only the other fields of those map files. Why: large layers are never typed by hand.

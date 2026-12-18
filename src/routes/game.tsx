import { createFileRoute } from "@tanstack/react-router";
import { GAME_TITLE } from "@/game/config";
import { GameScreen } from "@/components/game/GameScreen";

export const Route = createFileRoute("/game")({
  head: () => ({
    meta: [
      { title: GAME_TITLE },
      { name: "description", content: "A quiet pixel-art mystery in a walled city where nothing casts a shadow." },
      { property: "og:title", content: GAME_TITLE },
      { property: "og:description", content: "A quiet pixel-art mystery in a walled city where nothing casts a shadow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GameScreen,
});
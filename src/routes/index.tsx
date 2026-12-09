import { createFileRoute } from "@tanstack/react-router";
import { GameScreen } from "@/components/game/GameScreen";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "The Chalk Path" },
      { name: "description", content: "A quiet pixel-art village to wander." },
      { property: "og:title", content: "The Chalk Path" },
      { property: "og:description", content: "A quiet pixel-art village to wander." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GameScreen,
});

import { createFileRoute, Link } from "@tanstack/react-router";
import { GAME_TITLE } from "@/game/config";
import cover from "@/assets/city-cover.png.asset.json";
import uiCopy from "@/content/ui.json";

export const Route = createFileRoute("/")({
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
  component: CoverPage,
});

function CoverPage() {
  return (
    <main className="cover-page">
      <Link to="/game" className="cover-entrance" aria-label={uiCopy.home.openGame}>
        <img src={cover.url} alt={GAME_TITLE} width={1254} height={1254} fetchPriority="high" draggable={false} />
        <p>{uiCopy.home.tagline}</p>
      </Link>
    </main>
  );
}

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { cityMap } from "@/game/collection";
import type { Engine } from "@/game/engine";
import type { Action, CityRegion } from "@/game/types";
import uiCopy from "@/content/ui.json";
import journalCopy from "@/content/journal.json";
import { useMenuActions } from "./useMenuActions";

const copy = uiCopy.map;
const pts = (points: [number, number][]) => points.map((p) => p.join(",")).join(" ");
function centre(region: CityRegion): [number, number] {
  const n = region.points.length;
  return [region.points.reduce((sum, p) => sum + p[0], 0) / n, region.points.reduce((sum, p) => sum + p[1], 0) / n];
}

/**
 * "Map of the Walled City": a placeholder parchment drawing over the data in city_map.json.
 * The D-pad moves between revealed regions, A asks before travelling, B goes back.
 */
export function CityMapMenu({ engine, onBack }: { engine: Engine; onBack: () => void }) {
  const s = engine.state;
  const revealed = (r: CityRegion) => !r.unknown && s.revealedRegions.includes(r.id);
  const selectable = cityMap.regions.filter(revealed);
  const [cursor, setCursor] = useState(() => Math.max(0, selectable.findIndex((r) => r.mapId === s.mapId)));
  const [asking, setAsking] = useState(false);
  const [yes, setYes] = useState(true);
  const chosen = selectable[cursor];
  const here = cityMap.regions.find((r) => r.mapId === s.mapId);

  const ask = useCallback((index: number) => {
    setCursor(index);
    setYes(true);
    setAsking(true);
  }, []);
  const answer = useCallback((go: boolean) => {
    if (go && chosen) engine.travelTo(chosen.id);
    else setAsking(false);
  }, [engine, chosen]);

  const handle = useCallback((action: Action): boolean => {
    if (action === "cancel") {
      if (asking) setAsking(false);
      else onBack();
    } else if (asking) {
      if (action === "confirm") answer(yes);
      else setYes(!yes);
    } else if (action === "confirm") {
      if (chosen) ask(cursor);
    } else if (selectable.length > 0) {
      const step = action === "left" || action === "up" ? selectable.length - 1 : 1;
      setCursor((cursor + step) % selectable.length);
    }
    return true;
  }, [asking, yes, cursor, chosen, selectable.length, ask, answer, onBack]);
  useMenuActions(engine, handle);

  return (
    <div className="journal-shade">
      <section className="journal-panel map-panel" role="dialog" aria-modal="true" aria-label={copy.title}>
        <h1>{copy.title}</h1>
        <svg className="city-map" viewBox="0 0 160 144" role="group" aria-label={copy.title}>
          <defs>
            <pattern id="map-fog" width="7" height="7" patternUnits="userSpaceOnUse">
              <rect x="1" y="2" width="1" height="1" fill="var(--pal-clay)" opacity="0.55" />
              <rect x="5" y="5" width="1" height="1" fill="var(--pal-clay)" opacity="0.35" />
            </pattern>
            <pattern id="map-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="1" height="4" fill="var(--pal-clay)" opacity="0.7" />
            </pattern>
          </defs>
          <rect width="160" height="144" fill="var(--pal-paper)" />
          <polygon points={pts(cityMap.wall)} fill="url(#map-fog)" stroke="var(--pal-ink)" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x={cityMap.gate.x - 5} y={cityMap.gate.y - 3} width="10" height="7" fill="var(--pal-paper)" stroke="var(--pal-ink)" strokeWidth="1" />
          <line x1={cityMap.gate.x} y1={cityMap.gate.y - 3} x2={cityMap.gate.x} y2={cityMap.gate.y + 4} stroke="var(--pal-ink)" strokeWidth="1" />
          {cityMap.regions.map((region) => {
            const [cx, cy] = centre(region);
            const index = selectable.indexOf(region);
            if (index < 0) return <g key={region.id} className="map-unknown" aria-hidden="true">
              <polygon points={pts(region.points)} fill="url(#map-hatch)" stroke="var(--pal-clay)" strokeWidth="0.75" strokeDasharray="2 2" />
              <text x={cx} y={cy + 3} textAnchor="middle" fontSize="7" fill="var(--pal-ink)">?</text>
            </g>;
            return <g
              key={region.id} className="map-region" role="button" aria-label={region.name} aria-pressed={cursor === index}
              data-cursor={cursor === index} onClick={() => ask(index)}
            >
              <polygon
                points={pts(region.points)} fill="var(--pal-clay)" fillOpacity={cursor === index ? 0.55 : 0.3}
                stroke={cursor === index ? "var(--pal-accent)" : "var(--pal-ink)"} strokeWidth={cursor === index ? 1.75 : 0.75}
              />
              <text x={cx} y={region.points[region.points.length - 1]![1] - 2} textAnchor="middle" fontSize="3.5" fill="var(--pal-ink)">{region.name}</text>
            </g>;
          })}
          {here && <circle className="map-here" cx={centre(here)[0]} cy={centre(here)[1] - 1} r="2.2" fill="var(--pal-accent)" stroke="var(--pal-ink)" strokeWidth="0.6"><title>{copy.here}</title></circle>}
          {s.flags["fence_open"] === true && <g className="map-next">
            <path d={`M${cityMap.next.x - 9} ${cityMap.next.y} h7 v-3 l6 4.5 l-6 4.5 v-3 h-7 z`} fill="var(--pal-accent)" stroke="var(--pal-ink)" strokeWidth="0.6" />
            <text x={cityMap.next.x + 4} y={cityMap.next.y + 12} textAnchor="end" fontSize="4" fill="var(--pal-ink)">{copy.next}</text>
          </g>}
        </svg>
        {asking && chosen ? <div className="map-question" role="alertdialog" aria-label={copy.question.replace("{name}", chosen.name)}>
          <p>{copy.question.replace("{name}", chosen.name)}</p>
          <div className="journal-footer">
            <Button variant="ghost" className="journal-button" tabIndex={-1} data-cursor={yes} onMouseDown={(e) => e.preventDefault()} onClick={() => answer(true)}>{copy.yes}</Button>
            <Button variant="ghost" className="journal-button" tabIndex={-1} data-cursor={!yes} onMouseDown={(e) => e.preventDefault()} onClick={() => answer(false)}>{copy.no}</Button>
          </div>
        </div> : <div className="journal-footer">
          <Button variant="ghost" className="journal-button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onBack}>{journalCopy.back}</Button>
        </div>}
      </section>
    </div>
  );
}

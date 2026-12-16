import { useEffect, useReducer, useState } from "react";
import type { Engine } from "@/game/engine";
import { mapIds } from "@/game/maps";
import type { TimeOfDay } from "@/game/types";

const TIMES: TimeOfDay[] = ["day", "dusk", "night"];
const field = "w-full rounded border border-input bg-background px-1 py-0.5";
const btn = "rounded border border-input bg-secondary px-1.5 py-0.5 text-secondary-foreground";

/** Dev-only tools. Opened with the DEV button or the ` key; never shipped in the published game. */
export function DebugPanel({ engine }: { engine: Engine }) {
  const [open, setOpen] = useState(false);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [fragment, setFragment] = useState("");
  const [item, setItem] = useState("");
  const [flag, setFlag] = useState("");
  const [mapId, setMapId] = useState("test_room");
  const [x, setX] = useState("");
  const [y, setY] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Backquote") setOpen((o) => !o);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(refresh, 400);
    return () => window.clearInterval(id);
  }, [open]);

  const s = engine.state;
  const flags = Object.keys(s.flags).filter((f) => s.flags[f]);
  const num = (v: string) => (v.trim() === "" || Number.isNaN(Number(v)) ? undefined : Number(v));

  if (!open) return <button type="button" className="debug-toggle" aria-label="Open debug panel" onClick={() => setOpen(true)}>DEV</button>;
  return (
    <aside className="debug-panel bg-background text-foreground border border-border font-sans text-xs" aria-label="Debug panel">
      <div className="flex items-center justify-between gap-2">
        <strong>Debug</strong>
        <button type="button" className={btn} onClick={() => setOpen(false)}>Close</button>
      </div>
      <p data-testid="debug-status">{s.mapId} ({s.player.x}, {s.player.y}) · {s.time} · {engine.isMoving ? "moving" : engine.isFading ? "fading" : engine.mode} · {s.player.facing}</p>

      <div className="flex gap-1" role="group" aria-label="Time of day">
        {TIMES.map((t) => <button key={t} type="button" className={btn} aria-pressed={s.time === t} onClick={() => { engine.debugSetTime(t); refresh(); }}>{t}</button>)}
      </div>

      <label>Fragment id<input className={field} value={fragment} onChange={(e) => setFragment(e.target.value)} /></label>
      <div className="flex gap-1">
        <button type="button" className={btn} onClick={() => { engine.debugSetOwned("fragments", fragment.trim(), true); refresh(); }}>Add fragment</button>
        <button type="button" className={btn} onClick={() => { engine.debugSetOwned("fragments", fragment.trim(), false); refresh(); }}>Remove fragment</button>
      </div>
      <label>Item id<input className={field} value={item} onChange={(e) => setItem(e.target.value)} /></label>
      <div className="flex gap-1">
        <button type="button" className={btn} onClick={() => { engine.debugSetOwned("inventory", item.trim(), true); refresh(); }}>Add item</button>
        <button type="button" className={btn} onClick={() => { engine.debugSetOwned("inventory", item.trim(), false); refresh(); }}>Remove item</button>
        <button type="button" className={btn} onClick={() => { engine.debugAddAll(); refresh(); }}>Add all</button>
      </div>
      <p>Fragments: {s.fragments.join(", ") || "none"}<br />Items: {s.inventory.join(", ") || "none"}</p>

      <label>Flag name<input className={field} value={flag} onChange={(e) => setFlag(e.target.value)} /></label>
      <div className="flex gap-1">
        <button type="button" className={btn} onClick={() => { engine.debugSetFlag(flag.trim(), true); refresh(); }}>Set flag</button>
        <button type="button" className={btn} onClick={() => { engine.debugSetFlag(flag.trim(), false); refresh(); }}>Clear flag</button>
      </div>
      <p>Flags: {flags.join(", ") || "none"}</p>

      <label>Map<select className={field} value={mapId} onChange={(e) => setMapId(e.target.value)}>
        {mapIds().map((id) => <option key={id} value={id}>{id}</option>)}
      </select></label>
      <div className="flex gap-1">
        <label>x<input className={field} inputMode="numeric" value={x} onChange={(e) => setX(e.target.value)} /></label>
        <label>y<input className={field} inputMode="numeric" value={y} onChange={(e) => setY(e.target.value)} /></label>
      </div>
      <button type="button" className={btn} onClick={() => { engine.teleport(mapId, num(x), num(y)); refresh(); }}>Teleport</button>

      <p>Regions: {s.revealedRegions.join(", ") || "none"}</p>
      <div className="flex gap-1">
        <button type="button" className={btn} onClick={() => { engine.revealAllRegions(); refresh(); }}>Reveal all regions</button>
        <button type="button" className={btn} onClick={() => { engine.resetSave(); refresh(); }}>Reset save</button>
      </div>
    </aside>
  );
}

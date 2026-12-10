import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "@/game/config";
import { Engine, type UiSnapshot } from "@/game/engine";
import { getPalette } from "@/game/palette";
import { TouchControls } from "./TouchControls";
import { JournalMenu } from "./JournalMenu";
import { Button } from "@/components/ui/button";
import journalCopy from "@/content/journal.json";

export function GameScreen() {
  const [engine] = useState(() => new Engine());
  const [ui, setUi] = useState<UiSnapshot>(() => engine.snapshot());
  const [scale, setScale] = useState(2);
  const [touch, setTouch] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    engine.restore();
    const stopLoop = engine.start(ctx);
    const unsub = engine.subscribe(setUi);
    const detach = engine.input.attachKeyboard(window);
    const persist = () => engine.persist();
    window.addEventListener("pagehide", persist);
    return () => {
      stopLoop();
      unsub();
      detach();
      window.removeEventListener("pagehide", persist);
    };
  }, [engine]);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const upd = () => setTouch(mq.matches);
    upd();
    mq.addEventListener("change", upd);
    return () => mq.removeEventListener("change", upd);
  }, []);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setScale(Math.max(1, Math.floor(Math.min(width / SCREEN_WIDTH, height / SCREEN_HEIGHT))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pal = getPalette(ui.paletteName);
  const vars = Object.fromEntries(
    Object.entries(pal).map(([k, v]) => [`--pal-${k}`, v]),
  ) as CSSProperties;

  return (
    <div className="game-root" style={vars}>
      <div ref={areaRef} className="game-area">
        <div
          className="game-frame"
          style={{ width: SCREEN_WIDTH * scale, height: SCREEN_HEIGHT * scale }}
          onPointerDown={() => {
            if (ui.mode === "title") engine.input.press("confirm");
          }}
        >
          <canvas
            ref={canvasRef}
            width={SCREEN_WIDTH}
            height={SCREEN_HEIGHT}
            className="game-canvas"
            style={{ width: SCREEN_WIDTH * scale, height: SCREEN_HEIGHT * scale }}
          />
          <div
            className="game-overlay"
            style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT, transform: `scale(${scale})` }}
          >
            {ui.mode === "title" && (
              <div className="title-screen">
                <div className="title-name">{journalCopy.title}</div>
                <div className="title-hint">{journalCopy.titleHint}</div>
              </div>
            )}
            {ui.mode === "dialogue" && (
              <div className="dialogue-box" role="dialog" aria-live="polite">
                <p>{ui.text}</p>
                {ui.textDone && ui.hasMore && <span className="dialogue-arrow" aria-hidden />}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="select-row"><Button variant="ghost" className="select-button" aria-label={journalCopy.select} aria-expanded={ui.mode === "menu"} onClick={() => engine.toggleMenu()}>{journalCopy.select}</Button></div>
      {touch && <TouchControls input={engine.input} />}
      {ui.mode === "menu" && <JournalMenu ids={ui.discovered} onClose={() => engine.toggleMenu()} />}
    </div>
  );
}

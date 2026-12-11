import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "@/game/config";
import { Engine, type UiSnapshot } from "@/game/engine";
import { getPalette } from "@/game/palette";
import { TouchControls } from "./TouchControls";
import { JournalMenu } from "./JournalMenu";
import { Button } from "@/components/ui/button";
import {
  defaultFramePreference,
  getFrameVariables,
  loadFramePreference,
  saveFramePreference,
  type FramePreference,
} from "@/lib/frame";
import journalCopy from "@/content/journal.json";
import frameCopy from "@/content/frames.json";

export function GameScreen() {
  const [engine] = useState(() => new Engine());
  const [ui, setUi] = useState<UiSnapshot>(() => engine.snapshot());
  const [scale, setScale] = useState(2);
  const [touch, setTouch] = useState(false);
  const [frame, setFrame] = useState<FramePreference>(() => defaultFramePreference());
  const [framePreview, setFramePreview] = useState<FramePreference | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFrame(loadFramePreference());
  }, []);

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

  const previewFrame = useCallback((preference: FramePreference | null) => setFramePreview(preference), []);
  const applyFrame = useCallback((preference: FramePreference) => {
    saveFramePreference(preference);
    setFrame(preference);
    setFramePreview(null);
  }, []);
  const closeMenu = useCallback(() => {
    setFramePreview(null);
    engine.toggleMenu();
  }, [engine]);

  const pal = getPalette(ui.paletteName);
  const activeFrame = framePreview ?? frame;
  const vars = {
    ...Object.fromEntries(Object.entries(pal).map(([k, v]) => [`--pal-${k}`, v])),
    ...getFrameVariables(activeFrame),
  } as CSSProperties;

  return (
    <div className={`game-root${touch ? " is-touch" : ""}`} style={vars} data-frame={activeFrame.theme}>
      <div className="console-shell">
        <div className="screen-bezel">
          <div className="frame-status" aria-hidden="true"><span className="frame-led" /><span>{frameCopy.battery}</span></div>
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
          <div className="frame-band" aria-hidden="true">{frameCopy.band}</div>
        </div>
        <div className="select-row"><Button variant="ghost" className="select-button" aria-label={journalCopy.select} aria-expanded={ui.mode === "menu"} onClick={closeMenu}>{journalCopy.select}</Button></div>
        {touch && <TouchControls input={engine.input} />}
      </div>
      {ui.mode === "menu" && <JournalMenu
        ids={ui.discovered}
        onClose={closeMenu}
        engine={engine}
        frame={frame}
        onPreview={previewFrame}
        onApply={applyFrame}
      />}
    </div>
  );
}

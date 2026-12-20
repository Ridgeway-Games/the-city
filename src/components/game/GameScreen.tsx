import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { GAME_TITLE, SCREEN_HEIGHT, SCREEN_WIDTH } from "@/game/config";
import { Engine, type UiSnapshot } from "@/game/engine";
import { audio } from "@/game/audio";
import { AVATAR_SCALE, AVATAR_SLOTS } from "@/game/render";
import { getPalette } from "@/game/palette";
import { TouchControls } from "./TouchControls";
import { JournalMenu } from "./JournalMenu";
import { OpeningCutscene } from "./OpeningCutscene";
import { ShowPicker } from "./ShowPicker";
import { DebugPanel } from "./DebugPanel";
import uiCopy from "@/content/ui.json";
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

const titleLabels: Record<string, string> = uiCopy.title;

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
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => engine.setTitleMotion(!preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, [engine]);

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

  // Browsers keep sound off until the first key press or tap.
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener("keydown", unlock);
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("touchend", unlock, { passive: true });
    return () => {
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("touchend", unlock);
    };
  }, []);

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
                    <div className="title-name">{GAME_TITLE}</div>
                    <div className="game-options" role="menu">
                      {ui.options.map((id, index) => <button
                        key={id} type="button" role="menuitem" className="game-option" tabIndex={-1}
                        data-cursor={ui.cursor === index}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => engine.chooseTitle(index)}
                      >{titleLabels[id] ?? id}</button>)}
                    </div>
                  </div>
                )}
                {ui.mode === "avatar" && (
                  <div className="avatar-screen">
                    <div className="avatar-heading">{uiCopy.chooseSoul}</div>
                    {AVATAR_SLOTS.map((slot, index) => <button
                      key={index} type="button" className="avatar-pick" tabIndex={-1}
                      aria-label={index === 0 ? uiCopy.avatars.a : uiCopy.avatars.b}
                      aria-pressed={ui.cursor === index}
                      style={{ left: slot.x - 4, top: slot.y - 4, width: 16 * AVATAR_SCALE + 8, height: 16 * AVATAR_SCALE + 8 }}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => engine.pickAvatar(index === 0 ? "a" : "b")}
                    />)}
                  </div>
                )}
                {ui.mode === "cutscene" && <OpeningCutscene avatar={ui.avatar ?? "a"} onComplete={() => engine.completeCutscene()} />}
                {(ui.mode === "dialogue" || (ui.mode === "dream" && ui.text !== "")) && (
                  <div className="dialogue-box" role="dialog" aria-live="polite">
                    {ui.speaker && <span className="dialogue-speaker">{ui.speaker}</span>}
                    <p className={ui.silent ? "is-silent" : undefined}>{ui.text}</p>
                    {ui.textDone && ui.hasMore && <span className="dialogue-arrow" aria-hidden />}
                  </div>
                )}
                {ui.mode === "ending" && (
                  <div className="cutscene end-card">
                    <p>{uiCopy.chapterEnd}</p>
                    <button type="button" className="game-option" data-cursor="true" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => engine.returnToTitle()}>
                      {uiCopy.returnToTitle}
                    </button>
                  </div>
                )}
                {ui.mode === "choice" && (
                  <div className="dialogue-box has-choices" role="menu">
                    {ui.options.map((label, index) => <button
                      key={`${index}-${label}`} type="button" role="menuitem" className="game-option" tabIndex={-1}
                      data-cursor={ui.cursor === index}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => engine.chooseOption(index)}
                    >{label}</button>)}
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
      {ui.mode === "show" && <ShowPicker options={ui.options} cursor={ui.cursor} onChoose={(i) => engine.chooseShow(i)} onCancel={() => engine.cancelShow()} />}
      {import.meta.env.DEV && <DebugPanel engine={engine} />}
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

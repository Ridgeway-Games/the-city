import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { VOLUME_STEP } from "@/game/config";
import type { Engine } from "@/game/engine";
import type { Action } from "@/game/types";
import uiCopy from "@/content/ui.json";
import journalCopy from "@/content/journal.json";
import { useMenuActions } from "./useMenuActions";

const copy = uiCopy.sound;
const STEPS = Math.round(1 / VOLUME_STEP);

/** Mute, music volume and sound-effect volume. Up and down choose a row; left, right or A change it. */
export function SoundMenu({ engine, onBack }: { engine: Engine; onBack: () => void }) {
  const [row, setRow] = useState(0);
  const [settings, setSettings] = useState(engine.state.settings);
  const change = useCallback((index: number, direction: number) => {
    const s = engine.state.settings;
    if (index === 0) engine.updateSettings({ muted: !s.muted });
    else if (index === 1) engine.updateSettings({ musicVolume: s.musicVolume + direction * VOLUME_STEP });
    else engine.updateSettings({ sfxVolume: s.sfxVolume + direction * VOLUME_STEP });
    setSettings(engine.state.settings);
  }, [engine]);

  const handle = useCallback((action: Action): boolean => {
    if (action === "cancel") onBack();
    else if (action === "up") setRow((row + 2) % 3);
    else if (action === "down") setRow((row + 1) % 3);
    else if (action === "left") change(row, -1);
    else if (action === "right") change(row, 1);
    else if (action === "confirm" && row === 0) change(0, 0);
    return true;
  }, [onBack, row, change]);
  useMenuActions(engine, handle);

  const volume = (index: number, label: string, value: number) => {
    const level = Math.round(value / VOLUME_STEP);
    return <div className="sound-row" data-cursor={row === index} role="group" aria-label={label}>
      <span className="sound-label">{label}</span>
      <button type="button" className="sound-step" tabIndex={-1} aria-label={`${label} −`} onMouseDown={(e) => e.preventDefault()} onClick={() => { setRow(index); change(index, -1); }}>−</button>
      <span className="sound-pips" role="img" aria-label={`${level * 20}%`}>
        {Array.from({ length: STEPS }, (_, i) => <span key={i} className="sound-pip" data-on={i < level} />)}
      </span>
      <button type="button" className="sound-step" tabIndex={-1} aria-label={`${label} +`} onMouseDown={(e) => e.preventDefault()} onClick={() => { setRow(index); change(index, 1); }}>+</button>
      <span className="sound-value" aria-hidden="true">{level * 20}%</span>
    </div>;
  };

  return (
    <div className="journal-shade">
      <section className="journal-panel" role="dialog" aria-modal="true" aria-label={uiCopy.menu.sound}>
        <h1>{uiCopy.menu.sound}</h1>
        <div className="sound-rows">
          <div className="sound-row" data-cursor={row === 0}>
            <span className="sound-label">{copy.mute}</span>
            <Button variant="ghost" className="journal-button sound-toggle" role="switch" aria-checked={settings.muted} aria-label={copy.mute} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => { setRow(0); change(0, 0); }}>
              {settings.muted ? copy.on : copy.off}
            </Button>
          </div>
          {volume(1, copy.music, settings.musicVolume)}
          {volume(2, copy.sfx, settings.sfxVolume)}
        </div>
        <div className="journal-footer">
          <Button variant="ghost" className="journal-button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onBack}>{journalCopy.back}</Button>
        </div>
      </section>
    </div>
  );
}

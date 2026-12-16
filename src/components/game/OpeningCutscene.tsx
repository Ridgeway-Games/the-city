import type { Avatar } from "@/game/types";
import uiCopy from "@/content/ui.json";

/**
 * Placeholder opening cutscene: a black screen, one line and a skip control.
 * Replace the body freely; keep the props. Call onComplete once when it ends.
 */
export function OpeningCutscene({ avatar, onComplete }: { avatar: Avatar; onComplete: () => void }) {
  return (
    <div className="cutscene" data-avatar={avatar}>
      <p>{uiCopy.cutsceneLine}</p>
      <button type="button" className="game-option cutscene-skip" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onComplete}>
        {uiCopy.skip}
      </button>
    </div>
  );
}

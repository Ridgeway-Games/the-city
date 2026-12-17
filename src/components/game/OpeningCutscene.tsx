import type { Avatar } from "@/game/types";
import uiCopy from "@/content/ui.json";

/**
 * The engine draws the still from the gate dream; this overlay adds its caption.
 */
export function OpeningCutscene({ avatar, onComplete }: { avatar: Avatar; onComplete: () => void }) {
  return (
    <div className="cutscene opening-cutscene" data-avatar={avatar}>
      <p>{uiCopy.cutsceneLine}</p>
      <button type="button" className="game-option cutscene-skip" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onComplete}>
        {uiCopy.skip}
      </button>
    </div>
  );
}

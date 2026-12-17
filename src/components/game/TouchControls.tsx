import type { PointerEvent } from "react";
import type { Input } from "@/game/input";
import type { Action } from "@/game/types";

function Btn({ input, action, label, className }: { input: Input; action: Action; label: string; className: string }) {
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    input.press(action);
  };
  const up = () => input.release(action);
  return (
    <button
      type="button"
      aria-label={label}
      className={className}
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(e) => e.preventDefault()}
    >
      {action === "confirm" ? "A" : action === "cancel" ? "B" : ""}
    </button>
  );
}

export function TouchControls({ input }: { input: Input }) {
  return (
    <div className="touch-controls">
      <div className="dpad">
        <Btn input={input} action="up" label="Up" className="dpad-btn dpad-up" />
        <Btn input={input} action="left" label="Left" className="dpad-btn dpad-left" />
        <span className="dpad-btn dpad-mid" />
        <Btn input={input} action="right" label="Right" className="dpad-btn dpad-right" />
        <Btn input={input} action="down" label="Down" className="dpad-btn dpad-down" />
      </div>
      <div className="ab">
        <Btn input={input} action="cancel" label="B" className="ab-btn ab-b" />
        <Btn input={input} action="confirm" label="A" className="ab-btn ab-a" />
      </div>
    </div>
  );
}

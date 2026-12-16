import type { Action, Direction } from "./types";

const KEY_MAP: Record<string, Action> = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  KeyZ: "confirm", Space: "confirm", Enter: "confirm",
  KeyX: "cancel", Escape: "cancel", Backspace: "cancel",
  ShiftLeft: "select", ShiftRight: "select",
};

/** Keyboard and touch feed the same press/release calls. */
export class Input {
  private held: Direction[] = [];
  private pressed: Action[] = [];
  private devHandlers: Record<string, () => void> = {};

  press(a: Action): void {
    if (a === "confirm" || a === "cancel" || a === "select") this.pressed.push(a);
    else {
      if (!this.held.includes(a)) this.held.push(a);
      this.pressed.push(a);
    }
  }

  release(a: Action): void {
    this.held = this.held.filter((d) => d !== a);
  }

  /** Most recently pressed held direction. */
  heldDirection(): Direction | undefined {
    return this.held[this.held.length - 1];
  }

  /** Returns and clears one-shot presses since the last frame. */
  consume(): Action[] {
    const p = this.pressed;
    this.pressed = [];
    return p;
  }

  onDevKey(code: string, fn: () => void): void {
    this.devHandlers[code] = fn;
  }

  attachKeyboard(target: Window): () => void {
    const down = (e: KeyboardEvent) => {
      // Typing in a form field (the debug panel) never drives the game.
      if (e.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      const dev = this.devHandlers[e.code];
      if (dev && !e.repeat) {
        dev();
        return;
      }
      const a = KEY_MAP[e.code];
      if (!a) return;
      e.preventDefault();
      if (e.repeat) return;
      this.press(a);
    };
    const up = (e: KeyboardEvent) => {
      const a = KEY_MAP[e.code];
      if (a) this.release(a);
    };
    const blur = () => (this.held = []);
    target.addEventListener("keydown", down);
    target.addEventListener("keyup", up);
    target.addEventListener("blur", blur);
    return () => {
      target.removeEventListener("keydown", down);
      target.removeEventListener("keyup", up);
      target.removeEventListener("blur", blur);
    };
  }
}

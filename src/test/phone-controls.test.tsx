import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AudioSystem } from "@/game/audio/system";
import { TouchControls } from "@/components/game/TouchControls";
import { Input } from "@/game/input";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("phone audio", () => {
  it("requests media playback before creating the audio context", () => {
    const session = { type: "auto" };
    vi.stubGlobal("navigator", { audioSession: session });
    const ctor = vi.fn(function () {
      expect(session.type).toBe("playback");
      throw new Error("Audio unavailable in this test");
    });
    vi.stubGlobal("AudioContext", ctor);
    expect(() => new AudioSystem().unlock()).not.toThrow();
    expect(ctor).toHaveBeenCalledOnce();
    expect(session.type).toBe("playback");
  });

  it("still resumes audio when session selection is unsupported or refused", () => {
    for (const navigatorValue of [{}, { get audioSession() { throw new Error("Unsupported"); } }]) {
      vi.stubGlobal("navigator", navigatorValue);
      const resume = vi.fn().mockResolvedValue(undefined);
      const system = new AudioSystem();
      (system as unknown as { ctx: unknown }).ctx = { state: "suspended", resume };
      system.unlock();
      expect(resume).toHaveBeenCalledOnce();
    }
  });

  it("resumes iOS interrupted audio on another user gesture", () => {
    const resume = vi.fn().mockResolvedValue(undefined);
    const system = new AudioSystem();
    (system as unknown as { ctx: unknown }).ctx = { state: "interrupted", resume };
    system.unlock();
    expect(resume).toHaveBeenCalledOnce();
  });
});

describe("D-pad gestures", () => {
  it("blocks native dragging and releases held directions on capture loss or cancellation", () => {
    const input = new Input();
    render(<TouchControls input={input} />);
    const right = screen.getByRole("button", { name: /^Right$/ });
    right.setPointerCapture = vi.fn();
    expect(right.draggable).toBe(false);
    expect(fireEvent.dragStart(right)).toBe(false);
    fireEvent.pointerDown(right, { pointerId: 1 });
    expect(input.heldDirection()).toBe("right");
    fireEvent.lostPointerCapture(right, { pointerId: 1 });
    expect(input.heldDirection()).toBeUndefined();
    fireEvent.pointerDown(right, { pointerId: 2 });
    expect(input.heldDirection()).toBe("right");
    fireEvent.pointerCancel(right, { pointerId: 2 });
    expect(input.heldDirection()).toBeUndefined();
  });
});
import { beforeEach, describe, expect, it } from "vitest";
import paletteData from "@/content/palette.json";
import frameContent from "@/content/frames.json";
import { SAVE_KEY } from "@/game/config";
import { getPalette, PALETTE_NAMES } from "@/game/palette";
import {
  defaultFramePreference,
  FRAME_STORAGE_KEY,
  getFrameVariables,
  loadFramePreference,
  parseFramePreference,
  saveFramePreference,
} from "@/lib/frame";

beforeEach(() => localStorage.clear());

describe("case colours", () => {
  it("offers Classic, Midnight and Custom in that order with Classic as the default", () => {
    expect(frameContent.options.map((option) => option.id)).toEqual(["classic", "default", "custom"]);
    expect(frameContent.options.map((option) => option.label)).toEqual(["Classic", "Midnight", "Custom"]);
    expect(frameContent.title).toBe("Choose Case Colour");
    expect(defaultFramePreference().theme).toBe("classic");
    expect(loadFramePreference().theme).toBe("classic");
    expect(getFrameVariables(defaultFramePreference())["--frame-body"]).toBe(paletteData.frameColours.putty);
  });

  it("keeps Midnight and existing dark-case saves free of casing overrides", () => {
    const midnight = { ...defaultFramePreference(), theme: "default" as const };
    saveFramePreference(midnight);
    expect(loadFramePreference()).toEqual(midnight);
    expect(getFrameVariables(midnight)).toEqual({});
    expect(PALETTE_NAMES).toEqual(["day", "dusk", "night", "interior", "interior_night"]);
    const { traveller_pink, ...scenery } = getPalette("day");
    expect(Object.keys(scenery)).toHaveLength(16);
    expect(traveller_pink).toBe(paletteData.day.traveller_pink);
  });

  it("saves and restores the Classic choice locally", () => {
    const preference = { ...defaultFramePreference(), theme: "classic" as const };
    saveFramePreference(preference);
    expect(loadFramePreference()).toEqual(preference);
    expect(getFrameVariables(preference)["--frame-body"]).toBe(paletteData.frameColours.putty);
    expect(getFrameVariables(preference)["--frame-accent"]).toBe(paletteData.frameColours.burgundy);
  });

  it("restores exact Custom Body, Bezel and Buttons colours", () => {
    const preference = { theme: "custom" as const, custom: { body: "plum", bezel: "river", buttons: "ochre" } };
    saveFramePreference(preference);
    expect(loadFramePreference()).toEqual(preference);
    const variables = getFrameVariables(preference);
    expect(variables["--frame-body"]).toBe(paletteData.frameColours.plum);
    expect(variables["--frame-bezel"]).toBe(paletteData.frameColours.river);
    expect(variables["--frame-button"]).toBe(paletteData.frameColours.ochre);
  });

  it("rejects malformed preferences, removed themes and colours outside the curated swatches", () => {
    const custom = { body: "atoll", bezel: "charcoal", buttons: "offwhite" };
    expect(parseFramePreference({ theme: "custom" })).toEqual(defaultFramePreference());
    expect(parseFramePreference({ theme: "classicColour", custom })).toEqual(defaultFramePreference());
    expect(parseFramePreference({ theme: "custom", custom: { body: "neon", bezel: "ink", buttons: "putty" } })).toEqual(defaultFramePreference());
    localStorage.setItem(FRAME_STORAGE_KEY, "not-json");
    expect(loadFramePreference()).toEqual(defaultFramePreference());
  });

  it("does not change the separate game progress save", () => {
    const progress = '{"mapId":"village","player":{"x":9,"y":6,"facing":"down"},"flags":{},"discovered":[]}';
    localStorage.setItem(SAVE_KEY, progress);
    saveFramePreference({ ...defaultFramePreference(), theme: "custom" });
    expect(localStorage.getItem(SAVE_KEY)).toBe(progress);
  });
});

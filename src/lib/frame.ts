import { z } from "zod";
import paletteData from "@/content/palette.json";
import frameContent from "@/content/frames.json";

export type FrameTheme = "default" | "classic" | "classicColour" | "custom";
export type FramePart = "body" | "bezel" | "buttons";

export interface CustomFrameColours {
  body: string;
  bezel: string;
  buttons: string;
}

export interface FramePreference {
  theme: FrameTheme;
  custom: CustomFrameColours;
}

export const FRAME_STORAGE_KEY = "chalk-path-frame-v1";

const frameSchema = z.object({
  theme: z.enum(["default", "classic", "classicColour", "custom"]),
  custom: z.object({ body: z.string(), bezel: z.string(), buttons: z.string() }),
});

export function defaultFramePreference(): FramePreference {
  return { theme: "default", custom: { ...frameContent.customDefaults } };
}

function isFrameColour(value: string): boolean {
  return value in paletteData.frameColours;
}

export function parseFramePreference(value: unknown): FramePreference {
  const parsed = frameSchema.safeParse(value);
  if (!parsed.success) return defaultFramePreference();
  const { custom } = parsed.data;
  if (!isFrameColour(custom.body) || !isFrameColour(custom.bezel) || !isFrameColour(custom.buttons)) {
    return defaultFramePreference();
  }
  return { theme: parsed.data.theme, custom: { ...custom } };
}

/** Display preferences are separate from the game's progress save. */
export function loadFramePreference(): FramePreference {
  try {
    const raw = localStorage.getItem(FRAME_STORAGE_KEY);
    return raw ? parseFramePreference(JSON.parse(raw)) : defaultFramePreference();
  } catch {
    return defaultFramePreference();
  }
}

export function saveFramePreference(preference: FramePreference): void {
  try {
    localStorage.setItem(FRAME_STORAGE_KEY, JSON.stringify(preference));
  } catch {
    /* storage unavailable */
  }
}

export function getFrameColour(name: string): string {
  const colours = paletteData.frameColours;
  return colours[name as keyof typeof colours] ?? colours.ink;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return (linear[0] ?? 0) * 0.2126 + (linear[1] ?? 0) * 0.7152 + (linear[2] ?? 0) * 0.0722;
}

function contrastingText(background: string): string {
  return luminance(background) > 0.42 ? paletteData.frameColours.ink : paletteData.frameColours.paper;
}

/** CSS variables only; the canvas continues to use its own 16 palette roles. */
export function getFrameVariables(preference: FramePreference): Record<string, string> {
  if (preference.theme === "default") return {};
  const custom = preference.custom;
  const theme = preference.theme === "custom" ? {
    body: custom.body,
    bezel: custom.bezel,
    buttons: custom.buttons,
    select: custom.bezel,
    band: custom.buttons,
    led: custom.buttons,
  } : preference.theme === "classic" ? frameContent.themes.classic : frameContent.themes.classicColour;
  const body = getFrameColour(theme.body);
  const bezel = getFrameColour(theme.bezel);
  const buttons = getFrameColour(theme.buttons);
  const band = getFrameColour(theme.band);
  const select = getFrameColour(theme.select);
  return {
    "--frame-body": body,
    "--frame-bezel": bezel,
    "--frame-bezel-text": contrastingText(bezel),
    "--frame-accent": buttons,
    "--frame-button": buttons,
    "--frame-button-text": contrastingText(buttons),
    "--frame-select": select,
    "--frame-select-text": contrastingText(select),
    "--frame-band": band,
    "--frame-band-text": contrastingText(band),
    "--frame-led": getFrameColour(theme.led),
    "--frame-body-text": contrastingText(body),
  };
}

/** All tunable engine constants live here. */
/** The working title: used by the title screen, the menu and the page metadata. */
export const GAME_TITLE = "The City With No Shadows";
export const SCREEN_WIDTH = 160;
export const SCREEN_HEIGHT = 144;
export const TILE_SIZE = 16;
/** Milliseconds to walk one tile. Unhurried on purpose. */
export const MOVE_DURATION_MS = 260;
/** Typewriter speed, characters per second. */
export const TEXT_SPEED_CPS = 28;
export const START_MAP_ID = "village";
/** Where a new game begins once the opening cutscene ends (the map's own spawn tile). */
export const AFTER_CUTSCENE_MAP_ID = "gate_yard";
export const SAVE_KEY = "cosy-village-save-v1";
/** Dusk turns to night by itself after this much play. */
export const DUSK_DURATION_MS = 90_000;
/** Length of the fade played when the time of day changes. */
export const TIME_FADE_MS = 700;
/** Length of each slow fade in and out of a dream vignette. */
export const DREAM_FADE_MS = 1200;
/** How long the music takes to change with the time of day. */
export const MUSIC_CROSSFADE_MS = 3500;
/** Volume controls move in steps of this size. */
export const VOLUME_STEP = 0.2;
/** One gentle cycle of the decorative title-screen gate scene. */
export const TITLE_LOOP_MS = 8000;

import { useEffect } from "react";
import type { Engine } from "@/game/engine";
import type { Action } from "@/game/types";

/** While mounted, a menu screen receives the D-pad, A and B presses of the paused game. */
export function useMenuActions(engine: Engine, handler: (action: Action) => boolean): void {
  useEffect(() => {
    engine.setMenuActionHandler(handler);
    return () => engine.setMenuActionHandler(null);
  }, [engine, handler]);
}

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { realItems } from "@/game/collection";
import type { Engine } from "@/game/engine";
import type { Action } from "@/game/types";
import uiCopy from "@/content/ui.json";
import journalCopy from "@/content/journal.json";
import { useMenuActions } from "./useMenuActions";

const SLOTS = 12;
const COLUMNS = 4;

/** A 12-slot grid. The D-pad moves between slots; the chosen item's description shows below. */
export function InventoryMenu({ engine, onBack }: { engine: Engine; onBack: () => void }) {
  const [cursor, setCursor] = useState(0);
  const owned = engine.state.inventory.flatMap((id) => realItems.filter((item) => item.id === id));
  const selected = owned[cursor];

  const handle = useCallback((action: Action): boolean => {
    const step = action === "left" ? -1 : action === "right" ? 1 : action === "up" ? -COLUMNS : action === "down" ? COLUMNS : 0;
    if (action === "cancel") onBack();
    else if (step) setCursor((cursor + step + SLOTS) % SLOTS);
    return true;
  }, [onBack, cursor]);
  useMenuActions(engine, handle);

  return (
    <div className="journal-shade">
      <section className="journal-panel" role="dialog" aria-modal="true" aria-label={uiCopy.menu.inventory}>
        <h1>{uiCopy.menu.inventory}</h1>
        <div className="inventory-grid" role="listbox" aria-label={uiCopy.menu.inventory}>
          {Array.from({ length: SLOTS }, (_, index) => {
            const item = owned[index];
            return <button
              key={index} type="button" role="option" className="inventory-slot" tabIndex={-1}
              aria-selected={cursor === index}
              aria-label={item ? item.name : uiCopy.inventory.empty}
              data-cursor={cursor === index}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setCursor(index)}
            >{item?.name ?? ""}</button>;
          })}
        </div>
        <div className="inventory-detail" aria-live="polite">
          {selected ? <><h2>{selected.name}</h2><p>{selected.description}</p></> : <p>{uiCopy.inventory.nothing}</p>}
        </div>
        <div className="journal-footer">
          <Button variant="ghost" className="journal-button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onBack}>{journalCopy.back}</Button>
        </div>
      </section>
    </div>
  );
}

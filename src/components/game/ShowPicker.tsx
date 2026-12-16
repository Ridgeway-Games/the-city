import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import uiCopy from "@/content/ui.json";
import journalCopy from "@/content/journal.json";

interface ShowPickerProps {
  options: string[];
  cursor: number;
  onChoose: (index: number) => void;
  onCancel: () => void;
}

/** Lists what the player can show. The engine owns the cursor; B cancels. */
export function ShowPicker({ options, cursor, onChoose, onCancel }: ShowPickerProps) {
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('[data-cursor="true"]')?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  return (
    <div className="journal-shade">
      <section ref={panelRef} className="journal-panel" role="dialog" aria-modal="true" aria-label={uiCopy.show}>
        <h1>{uiCopy.show}</h1>
        <div className="journal-scroll">
          <div className="journal-options" role="menu">
            {options.map((label, index) => <Button
              key={`${index}-${label}`}
              variant="ghost"
              className="journal-button"
              role="menuitem"
              tabIndex={-1}
              data-cursor={cursor === index}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onChoose(index)}
            >{label}</Button>)}
          </div>
        </div>
        <div className="journal-footer">
          <Button variant="ghost" className="journal-button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onCancel}>{journalCopy.back}</Button>
        </div>
      </section>
    </div>
  );
}

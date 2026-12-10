import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { journalEntries, journalHint, revealedLines } from "@/game/journal";
import copy from "@/content/journal.json";

export function JournalMenu({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const [view, setView] = useState<"menu" | "journal" | "hint">("menu");
  const firstButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { firstButton.current?.focus(); }, []);
  const entries = journalEntries(ids);
  return (
    <div className="journal-shade">
      <section className="journal-panel" role="dialog" aria-modal="true" aria-label={copy[view]}>
        <h1>{copy[view]}</h1>
        {view === "menu" ? <div className="journal-options">
          <Button ref={firstButton} variant="ghost" className="journal-button" onClick={() => setView("journal")}>{copy.journal}</Button>
          <Button variant="ghost" className="journal-button" onClick={() => setView("hint")}>{copy.hint}</Button>
          <Button variant="ghost" className="journal-button" onClick={onClose}>{copy.resume}</Button>
        </div> : <>
          <div className="journal-scroll" aria-live="polite">
            <p className="journal-thoughts">{view === "hint" ? journalHint(ids) : entries.length ? entries.map((entry) => `- ${entry}`).join("\n") : copy.empty}</p>
            {view === "journal" && ids.length > 0 && <div className="journal-sources"><h2>{copy.sources}</h2>{revealedLines(ids).map((line) => <p key={line.id}>{line.text}</p>)}</div>}
          </div>
          <div className="journal-footer"><Button variant="ghost" className="journal-button" onClick={() => setView("menu")}>{copy.back}</Button></div>
        </>}
      </section>
    </div>
  );
}

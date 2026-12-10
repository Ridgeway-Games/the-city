import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { getJournalThoughts } from "@/lib/journal.functions";
import { revealedLines } from "@/game/journal";
import copy from "@/content/journal.json";

export function JournalMenu({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const [view, setView] = useState<"menu" | "journal" | "hint">("menu");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const cache = useRef(new Map<string, string>());
  const alive = useRef(true);
  const firstButton = useRef<HTMLButtonElement>(null);
  const generate = useServerFn(getJournalThoughts);
  useEffect(() => { alive.current = true; firstButton.current?.focus(); return () => { alive.current = false; }; }, []);

  const open = async (kind: "journal" | "hint") => {
    setView(kind);
    setFailed(false);
    const saved = cache.current.get(kind);
    if (saved) { setText(saved); return; }
    if (kind === "journal" && ids.length === 0) { setText(copy.empty); return; }
    setBusy(true);
    setText("");
    try {
      const result = await generate({ data: { kind, ids } });
      if (!alive.current) return;
      setText(result.text);
      setFailed(result.failed);
      if (!result.failed) cache.current.set(kind, result.text);
    } catch {
      if (!alive.current) return;
      setText(copy.error); setFailed(true);
    } finally { if (alive.current) setBusy(false); }
  };

  return (
    <div className="journal-shade">
      <section className="journal-panel" role="dialog" aria-modal="true" aria-label={copy[view]}>
        <h1>{copy[view]}</h1>
        {view === "menu" ? <div className="journal-options">
          <Button ref={firstButton} variant="ghost" className="journal-button" onClick={() => void open("journal")}>{copy.journal}</Button>
          <Button variant="ghost" className="journal-button" onClick={() => void open("hint")}>{copy.hint}</Button>
          <Button variant="ghost" className="journal-button" onClick={onClose}>{copy.resume}</Button>
        </div> : <>
          <div className="journal-scroll" aria-live="polite" aria-busy={busy}>
            <p className="journal-thoughts">{busy ? copy.loading : text}</p>
            {view === "journal" && ids.length > 0 && <div className="journal-sources"><h2>{copy.sources}</h2>{revealedLines(ids).map((line) => <p key={line.id}>{line.text}</p>)}</div>}
          </div>
          <div className="journal-footer">
            {failed && <Button variant="ghost" className="journal-button" onClick={() => void open(view)}>{copy.retry}</Button>}
            <Button variant="ghost" className="journal-button" disabled={busy} onClick={() => setView("menu")}>{copy.back}</Button>
          </div>
        </>}
      </section>
    </div>
  );
}
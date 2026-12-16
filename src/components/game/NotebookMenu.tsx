import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { dreams, notes, realFragments } from "@/game/collection";
import { journalEntries } from "@/game/journal";
import type { Engine } from "@/game/engine";
import type { Action } from "@/game/types";
import uiCopy from "@/content/ui.json";
import journalCopy from "@/content/journal.json";
import { useMenuActions } from "./useMenuActions";

const copy = uiCopy.notebook;
const tabs = [copy.fragments, copy.dreams, copy.notes];

/** Fragments, dreams and notes. Left and right change tab, up and down move, A replays a dream, B goes back. */
export function NotebookMenu({ engine, onBack }: { engine: Engine; onBack: () => void }) {
  const [tab, setTab] = useState(0);
  const [cursor, setCursor] = useState(0);
  const panelRef = useRef<HTMLElement>(null);
  const s = engine.state;
  const found = realFragments.filter((f) => s.fragments.includes(f.id)).length;
  const noteLines = [...notes.filter((n) => s.notes.includes(n.id)).map((n) => n.text), ...journalEntries(s.discovered)];
  const rows = [realFragments.length, dreams.length, noteLines.length][tab] ?? 0;

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('[data-cursor="true"]')?.scrollIntoView({ block: "nearest" });
  }, [tab, cursor]);

  const openTab = useCallback((index: number) => {
    setTab((index + tabs.length) % tabs.length);
    setCursor(0);
  }, []);
  const replay = useCallback((index: number) => {
    const dream = dreams[index];
    if (dream) engine.replayDream(dream.id);
  }, [engine]);

  const handle = useCallback((action: Action): boolean => {
    if (action === "cancel") onBack();
    else if (action === "left") openTab(tab - 1);
    else if (action === "right") openTab(tab + 1);
    else if (action === "up" && rows > 0) setCursor((cursor + rows - 1) % rows);
    else if (action === "down" && rows > 0) setCursor((cursor + 1) % rows);
    else if (action === "confirm" && tab === 1) replay(cursor);
    return true;
  }, [onBack, openTab, replay, tab, cursor, rows]);
  useMenuActions(engine, handle);

  return (
    <div className="journal-shade">
      <section ref={panelRef} className="journal-panel" role="dialog" aria-modal="true" aria-label={uiCopy.menu.notebook}>
        <h1>{uiCopy.menu.notebook}</h1>
        <div className="notebook-tabs" role="tablist">
          {tabs.map((label, index) => <button
            key={label} type="button" role="tab" className="notebook-tab" tabIndex={-1}
            aria-selected={tab === index}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => openTab(index)}
          >{label}</button>)}
        </div>
        <div className="journal-scroll" role="tabpanel" aria-label={tabs[tab]}>
          {tab === 0 && <>
            <p className="notebook-count">{found} / {realFragments.length}</p>
            <ul className="notebook-list">
              {realFragments.map((f, index) => <li key={f.id} className="notebook-row" data-cursor={cursor === index}>
                {s.fragments.includes(f.id) ? <>
                  <span className="time-glyph" data-time={f.time} role="img" aria-label={copy.times[f.time]} />
                  <span><span className="notebook-phrase">{f.phrase}</span><span className="notebook-source">{f.source}</span></span>
                </> : <span className="notebook-unfound">{copy.unfound}</span>}
              </li>)}
            </ul>
          </>}
          {tab === 1 && <ul className="notebook-list">
            {dreams.map((dream, index) => {
              const read = s.dreamsRead.includes(dream.id);
              return <li key={dream.id} className="notebook-row" data-cursor={cursor === index}>
                {read ? <>
                  <span className="notebook-phrase">{dream.name}</span>
                  <Button variant="ghost" className="journal-button notebook-replay" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => replay(index)}>{copy.replay}</Button>
                </> : <span className="notebook-unfound">{copy.notDreamed}</span>}
              </li>;
            })}
          </ul>}
          {tab === 2 && (noteLines.length ? <ul className="notebook-list">
            {noteLines.map((line, index) => <li key={`${index}-${line}`} className="notebook-row" data-cursor={cursor === index}><span className="notebook-phrase">{line}</span></li>)}
          </ul> : <p className="journal-thoughts">{copy.noNotes}</p>)}
        </div>
        <div className="journal-footer">
          <Button variant="ghost" className="journal-button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={onBack}>{journalCopy.back}</Button>
        </div>
      </section>
    </div>
  );
}

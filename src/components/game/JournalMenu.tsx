import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { journalHint } from "@/game/journal";
import uiCopy from "@/content/ui.json";
import { NotebookMenu } from "./NotebookMenu";
import { InventoryMenu } from "./InventoryMenu";
import { CityMapMenu } from "./CityMapMenu";
import { SoundMenu } from "./SoundMenu";
import type { Action } from "@/game/types";
import { GAME_TITLE } from "@/game/config";
import type { Engine } from "@/game/engine";
import {
  defaultFramePreference,
  getFrameColour,
  type FramePart,
  type FramePreference,
  type FrameTheme,
} from "@/lib/frame";
import copy from "@/content/journal.json";
import frameCopy from "@/content/frames.json";

type View = "menu" | "notebook" | "inventory" | "map" | "sound" | "hint" | "frame" | "custom";
/** These screens handle their own navigation. */
const OWN_SCREENS: readonly View[] = ["notebook", "inventory", "map", "sound"];

const rootItems = [
  { id: "notebook", label: uiCopy.menu.notebook },
  { id: "inventory", label: uiCopy.menu.inventory },
  { id: "map", label: uiCopy.menu.map },
  { id: "sound", label: uiCopy.menu.sound },
  { id: "hint", label: copy.hint },
  { id: "frame", label: uiCopy.menu.frame },
  { id: "resume", label: copy.resume },
] as const;
const frameOptions = frameCopy.options as { id: FrameTheme; label: string }[];
const customRows = frameCopy.rows as { id: FramePart; label: string }[];
const FRAME_ROOT_ITEM = rootItems.findIndex((item) => item.id === "frame");
const CUSTOM_OPTION = frameOptions.findIndex((option) => option.id === "custom");
const CUSTOM_APPLY_ROW = customRows.length;
const CUSTOM_RESET_ROW = customRows.length + 1;

interface JournalMenuProps {
  ids: string[];
  onClose: () => void;
  engine: Engine;
  frame: FramePreference;
  onPreview: (preference: FramePreference | null) => void;
  onApply: (preference: FramePreference) => void;
}

export function JournalMenu({ ids, onClose, engine, frame, onPreview, onApply }: JournalMenuProps) {
  const [view, setView] = useState<View>("menu");
  const [cursor, setCursor] = useState(0);
  const [customRow, setCustomRow] = useState(0);
  const [draft, setDraft] = useState<FramePreference>(frame);
  const [saved, setSaved] = useState<FramePreference>(frame);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => () => onPreview(null), [onPreview]);

  useEffect(() => {
    const selected = panelRef.current?.querySelector<HTMLElement>('[data-cursor="true"]');
    selected?.focus({ preventScroll: true });
    selected?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [view, cursor, customRow, draft]);

  const previewFrame = useCallback((preference: FramePreference) => {
    setDraft(preference);
    onPreview(preference);
  }, [onPreview]);

  const applyFrame = useCallback((preference: FramePreference) => {
    setSaved(preference);
    setDraft(preference);
    onApply(preference);
  }, [onApply]);

  const openFrame = useCallback(() => {
    setDraft(saved);
    setCursor(Math.max(0, frameOptions.findIndex((option) => option.id === saved.theme)));
    setView("frame");
    onPreview(null);
  }, [saved, onPreview]);

  const previewFrameOption = useCallback((index: number) => {
    const option = frameOptions[index];
    if (!option) return;
    setCursor(index);
    previewFrame({ ...draft, theme: option.id });
  }, [draft, previewFrame]);

  const openCustom = useCallback(() => {
    setCustomRow(0);
    setView("custom");
    previewFrame({ ...draft, theme: "custom" });
  }, [draft, previewFrame]);

  const chooseFrameOption = useCallback((index: number) => {
    const option = frameOptions[index];
    if (!option) return;
    setCursor(index);
    const next = { ...draft, theme: option.id };
    if (option.id === "custom") {
      setCustomRow(0);
      setView("custom");
      previewFrame(next);
    } else {
      applyFrame(next);
      onPreview(null);
    }
  }, [draft, applyFrame, onPreview, previewFrame]);

  const setCustomColour = useCallback((part: FramePart, colour: string) => {
    previewFrame({
      ...draft,
      theme: "custom",
      custom: { ...draft.custom, [part]: colour },
    });
  }, [draft, previewFrame]);

  const cancelCustom = useCallback(() => {
    setDraft(saved);
    setCursor(Math.max(0, frameOptions.findIndex((option) => option.id === saved.theme)));
    setView("frame");
    onPreview(null);
  }, [saved, onPreview]);

  const cancelFrame = useCallback(() => {
    setDraft(saved);
    setCursor(FRAME_ROOT_ITEM);
    setView("menu");
    onPreview(null);
  }, [saved, onPreview]);

  const chooseCustomRow = useCallback((row: number) => {
    if (row < customRows.length) return;
    if (row === CUSTOM_APPLY_ROW) {
      const next = { ...draft, theme: "custom" as const };
      applyFrame(next);
      setCursor(CUSTOM_OPTION);
      setView("frame");
      onPreview(null);
      return;
    }
    if (row === CUSTOM_RESET_ROW) {
      const next = defaultFramePreference();
      applyFrame(next);
      setCursor(Math.max(0, frameOptions.findIndex((option) => option.id === next.theme)));
      setView("frame");
      onPreview(null);
    }
  }, [draft, applyFrame, onPreview]);

  const activateRoot = useCallback((index: number) => {
    const item = rootItems[index];
    if (!item) return;
    if (item.id === "resume") onClose();
    else if (item.id === "frame") openFrame();
    else {
      setView(item.id);
      onPreview(null);
    }
  }, [onClose, openFrame, onPreview]);

  const handleAction = useCallback((action: Action): boolean => {
    if (action === "cancel") {
      if (view === "menu") return false;
      if (view === "custom") cancelCustom();
      else if (view === "frame") cancelFrame();
      else {
        setCursor(rootItems.findIndex((item) => item.id === view));
        setView("menu");
      }
      return true;
    }

    if (view === "hint") return true;
    if (view === "menu") {
      if (action === "confirm") activateRoot(cursor);
      else if (action === "up" || action === "left") setCursor((cursor + rootItems.length - 1) % rootItems.length);
      else if (action === "down" || action === "right") setCursor((cursor + 1) % rootItems.length);
      return true;
    }
    if (view === "frame") {
      if (action === "confirm") chooseFrameOption(cursor);
      else if (action === "up" || action === "left") previewFrameOption((cursor + frameOptions.length - 1) % frameOptions.length);
      else if (action === "down" || action === "right") previewFrameOption((cursor + 1) % frameOptions.length);
      return true;
    }

    if (action === "confirm") chooseCustomRow(customRow);
    else if (action === "up") setCustomRow((customRow + CUSTOM_RESET_ROW) % (CUSTOM_RESET_ROW + 1));
    else if (action === "down") setCustomRow((customRow + 1) % (CUSTOM_RESET_ROW + 1));
    else if ((action === "left" || action === "right") && customRow < customRows.length) {
      const row = customRows[customRow];
      if (!row) return true;
      const current = frameCopy.swatches.findIndex((swatch) => swatch.id === draft.custom[row.id]);
      const offset = action === "left" ? frameCopy.swatches.length - 1 : 1;
      const next = frameCopy.swatches[(Math.max(0, current) + offset) % frameCopy.swatches.length];
      if (next) setCustomColour(row.id, next.id);
    }
    return true;
  }, [view, cursor, customRow, draft, activateRoot, chooseFrameOption, previewFrameOption, cancelCustom, cancelFrame, chooseCustomRow, setCustomColour]);

  const ownScreen = OWN_SCREENS.includes(view);
  useEffect(() => {
    if (ownScreen) return;
    engine.setMenuActionHandler(handleAction);
    return () => engine.setMenuActionHandler(null);
  }, [engine, handleAction, ownScreen]);
  const backToMenu = useCallback(() => {
    setCursor(rootItems.findIndex((item) => item.id === view));
    setView("menu");
  }, [view]);

  const heading = view === "custom" ? frameCopy.customTitle : view === "frame" ? frameCopy.title : view === "hint" ? copy.hint : GAME_TITLE;

  if (view === "notebook") return <NotebookMenu engine={engine} onBack={backToMenu} />;
  if (view === "inventory") return <InventoryMenu engine={engine} onBack={backToMenu} />;
  if (view === "map") return <CityMapMenu engine={engine} onBack={backToMenu} />;
  if (view === "sound") return <SoundMenu engine={engine} onBack={backToMenu} />;

  return (
    <div className="journal-shade">
      <section
        ref={panelRef}
        className={`journal-panel ${view === "frame" || view === "custom" ? "frame-panel" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") event.preventDefault();
        }}
      >
        <h1>{heading}</h1>
        {view === "menu" && <div className="journal-options" role="menu">
          {rootItems.map((item, index) => <Button
            key={item.id}
            variant="ghost"
            className="journal-button"
            role="menuitem"
            data-cursor={cursor === index}
            tabIndex={cursor === index ? 0 : -1}
            onMouseEnter={() => setCursor(index)}
            onClick={() => activateRoot(index)}
          >{item.label}</Button>)}
        </div>}

        {view === "hint" && <>
          <div className="journal-scroll" aria-live="polite">
            <p className="journal-thoughts">{journalHint(ids, engine.state)}</p>
          </div>
          <div className="journal-footer"><Button variant="ghost" className="journal-button" data-cursor="true" onClick={() => setView("menu")}>{copy.back}</Button></div>
        </>}

        {view === "frame" && <>
          <div className="journal-options frame-options" role="menu" aria-label={frameCopy.title}>
            {frameOptions.map((option, index) => <Button
              key={option.id}
              variant="ghost"
              className="journal-button frame-option"
              role="menuitemradio"
              aria-checked={draft.theme === option.id}
              data-cursor={cursor === index}
              tabIndex={cursor === index ? 0 : -1}
              onMouseEnter={() => previewFrameOption(index)}
              onClick={() => chooseFrameOption(index)}
            >{option.label}</Button>)}
          </div>
          <div className="journal-footer"><Button variant="ghost" className="journal-button" onClick={cancelFrame}>{copy.back}</Button></div>
        </>}

        {view === "custom" && <>
          <div className="journal-scroll frame-custom-scroll">
            {customRows.map((row, rowIndex) => <div className="frame-custom-row" key={row.id}>
              <h2>{row.label}</h2>
              <div className="frame-swatches" role="group" aria-label={row.label}>
                {frameCopy.swatches.map((swatch) => {
                  const selected = draft.custom[row.id] === swatch.id;
                  return <button
                    type="button"
                    key={swatch.id}
                    className="frame-swatch"
                    style={{ "--swatch": getFrameColour(swatch.id) } as CSSProperties}
                    aria-label={`${row.label}: ${swatch.label}`}
                    aria-pressed={selected}
                    data-cursor={customRow === rowIndex && selected}
                    tabIndex={customRow === rowIndex && selected ? 0 : -1}
                    onMouseEnter={() => {
                      setCustomRow(rowIndex);
                      setCustomColour(row.id, swatch.id);
                    }}
                    onClick={() => setCustomColour(row.id, swatch.id)}
                  />;
                })}
              </div>
            </div>)}
            <div className="journal-options frame-custom-actions">
              <Button variant="ghost" className="journal-button" data-cursor={customRow === CUSTOM_APPLY_ROW} tabIndex={customRow === CUSTOM_APPLY_ROW ? 0 : -1} onMouseEnter={() => setCustomRow(CUSTOM_APPLY_ROW)} onClick={() => chooseCustomRow(CUSTOM_APPLY_ROW)}>{frameCopy.apply}</Button>
              <Button variant="ghost" className="journal-button" data-cursor={customRow === CUSTOM_RESET_ROW} tabIndex={customRow === CUSTOM_RESET_ROW ? 0 : -1} onMouseEnter={() => setCustomRow(CUSTOM_RESET_ROW)} onClick={() => chooseCustomRow(CUSTOM_RESET_ROW)}>{frameCopy.reset}</Button>
            </div>
          </div>
          <div className="journal-footer"><Button variant="ghost" className="journal-button" onClick={cancelCustom}>{copy.back}</Button></div>
        </>}
      </section>
    </div>
  );
}

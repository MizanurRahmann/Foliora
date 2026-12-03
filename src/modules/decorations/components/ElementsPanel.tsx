import { useEffect, useMemo, useState } from "react";

import "./ElementsPanel.scss";
import "../../shelf/components/addBookPanel/AddBookPanel.scss";

import { listCatalog } from "../../../api/decorations";
import { toAppError, type AppError } from "../../../api/error";
import SidePanel from "../../global/components/sidePanel/SidePanel";
import type { CatalogEntry, ShelfData } from "../../shelf/types";
import { slotLabel } from "../../shelf/utils/library";
import { placeTargets } from "../../shelf/utils/moves";
import { assetUrl } from "../assets";

type Placement = "first" | "choose";

interface ElementsPanelProps {
  isOpen: boolean;
  shelves: readonly ShelfData[];
  onClose: () => void;
  onAdd: (entry: CatalogEntry, at?: { shelfId: number; start: number }) => Promise<AppError | null>;
}

const spacesLabel = (span: number) => (span === 1 ? "1 space" : `${span} spaces`);

// The decoration library: pick an element, then put it in the first free place or choose one.
function ElementsPanel({ isOpen, shelves, onClose, onAdd }: ElementsPanelProps) {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [placement, setPlacement] = useState<Placement>("first");
  const [shelfId, setShelfId] = useState<number | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Read the catalog each time the panel opens; it is small.
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setLoadError(null);
    listCatalog()
      .then((entries) => {
        setCatalog(entries);
        setSelectedId((current) => current ?? entries[0]?.id ?? null);
      })
      .catch((err) => setLoadError(toAppError(err).message));
  }, [isOpen]);

  const selected = catalog.find((entry) => entry.id === selectedId) ?? null;
  const targets = useMemo(() => (selected ? placeTargets(shelves, selected.defaultSpan) : []), [shelves, selected]);
  const shelfTargets = targets.find((target) => target.shelf.id === shelfId) ?? targets[0] ?? null;
  const chosenStart = shelfTargets?.starts.includes(start ?? -1) ? start : (shelfTargets?.starts[0] ?? null);
  const hasRoom = targets.length > 0;

  const handleAdd = async () => {
    if (!selected) return;
    const at =
      placement === "choose" && shelfTargets && chosenStart !== null
        ? { shelfId: shelfTargets.shelf.id, start: chosenStart }
        : undefined;
    setIsBusy(true);
    setError(null);
    const failure = await onAdd(selected, at);
    setIsBusy(false);
    if (failure) setError(failure.message);
    else onClose();
  };

  const footer = (
    <>
      <button type="button" className="add-book__button add-book__button--w30" onClick={onClose}>
        Cancel
      </button>
      <button
        type="button"
        className="add-book__button add-book__button--primary add-book__button--w70"
        disabled={!selected || !hasRoom || isBusy}
        onClick={() => void handleAdd()}
      >
        {isBusy ? "Adding..." : "Add to shelf"}
      </button>
    </>
  );

  return (
    <SidePanel isOpen={isOpen} title="Decorations" onClose={onClose} footer={footer}>
      <div className="elements">
        {loadError && (
          <p className="add-book__error" role="alert">
            Could not load the decorations: {loadError}
          </p>
        )}

        <div className="elements__grid" role="radiogroup" aria-label="Decoration">
          {catalog.map((entry) => {
            const url = assetUrl(entry.assetKey);
            const isSelected = entry.id === selectedId;
            return (
              <button
                key={entry.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`elements__card${isSelected ? " elements__card--selected" : ""}`}
                onClick={() => {
                  setError(null);
                  setSelectedId(entry.id);
                }}
              >
                <span className="elements__picture">{url && <img src={url} alt="" />}</span>
                <span className="elements__name">{entry.name}</span>
                <span className="elements__span">{spacesLabel(entry.defaultSpan)}</span>
              </button>
            );
          })}
        </div>

        {selected && !hasRoom && (
          <p className="add-book__error" role="alert">
            No shelf has {spacesLabel(selected.defaultSpan)} free in a row. Free up some space first.
          </p>
        )}

        {selected && hasRoom && (
          <fieldset className="elements__placement">
            <legend>Where</legend>
            <label>
              <input type="radio" name="placement" checked={placement === "first"} onChange={() => setPlacement("first")} />
              First free space
            </label>
            <label>
              <input type="radio" name="placement" checked={placement === "choose"} onChange={() => setPlacement("choose")} />
              Choose a place
            </label>

            {placement === "choose" && shelfTargets && (
              <div className="add-book__row">
                <label className="add-book__field">
                  Shelf
                  <select
                    value={shelfTargets.shelf.id}
                    onChange={(event) => {
                      setShelfId(Number(event.target.value));
                      setStart(null);
                    }}
                  >
                    {targets.map(({ shelf }) => (
                      <option key={shelf.id} value={shelf.id}>
                        {shelf.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="add-book__field">
                  {selected.defaultSpan > 1 ? "Starting slot" : "Slot"}
                  <select value={chosenStart ?? ""} onChange={(event) => setStart(Number(event.target.value))}>
                    {shelfTargets.starts.map((value) => (
                      <option key={value} value={value}>
                        {slotLabel(value, selected.defaultSpan)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </fieldset>
        )}

        {error && (
          <p className="add-book__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </SidePanel>
  );
}

export default ElementsPanel;

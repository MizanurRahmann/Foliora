import { useEffect, useMemo, useState } from "react";

import "./ElementsPanel.scss";
import "../../shelf/components/addBookPanel/AddBookPanel.scss";

import { listCatalog } from "../../../api/decorations";
import { toAppError, type AppError } from "../../../api/error";
import SidePanel from "../../global/components/sidePanel/SidePanel";
import type { CatalogEntry, ShelfData } from "../../shelf/types";
import { firstFit } from "../../shelf/placement";
import { layoutsOf } from "../../shelf/utils/moves";
import { assetUrl } from "../assets";

interface ElementsPanelProps {
  isOpen: boolean;
  shelves: readonly ShelfData[];
  onClose: () => void;
  onAdd: (entry: CatalogEntry) => Promise<AppError | null>;
}

const spacesLabel = (span: number) => (span === 1 ? "1 space" : `${span} spaces`);

// The decoration library: pick an element and it goes in the first free place.
function ElementsPanel({ isOpen, shelves, onClose, onAdd }: ElementsPanelProps) {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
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
  // Whether any shelf has a long enough free run; the add itself picks the first one.
  const hasRoom = useMemo(
    () => (selected ? firstFit(layoutsOf(shelves), selected.defaultSpan) !== null : false),
    [shelves, selected],
  );

  const handleAdd = async () => {
    if (!selected) return;
    setIsBusy(true);
    setError(null);
    const failure = await onAdd(selected);
    setIsBusy(false);
    if (failure) setError(failure.message);
    else onClose();
  };

  const footer = (
    <button
      type="button"
      className="add-book__button add-book__button--primary"
      disabled={!selected || !hasRoom || isBusy}
      onClick={() => void handleAdd()}
    >
      {isBusy ? "Adding..." : "Add to shelf"}
    </button>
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
            There is no space for {selected.name}: no shelf has {spacesLabel(selected.defaultSpan)} free in a row.
            Free up some space first.
          </p>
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

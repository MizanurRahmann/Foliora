import { useState } from "react";
import { PiArrowDown, PiArrowUp, PiPlus, PiTrash } from "react-icons/pi";

import type { AppError } from "../../api/error";
import { DEFAULT_SHELF_CAPACITY } from "../shelf/constants";
import type { ActionResult } from "../shelf/hooks/useShelves";
import type { ShelfData } from "../shelf/types";
import { moveId } from "../shelf/utils/reorder";
import Tooltip from "../global/components/tooltip/Tooltip";
import ShelfNameInput from "./ShelfNameInput";

interface ShelfSettingsProps {
  shelves: ShelfData[];
  onCreate: (name: string, capacity: number) => ActionResult;
  onRename: (id: number, name: string, capacity: number) => ActionResult;
  onReorder: (ids: number[]) => ActionResult;
  onDelete: (id: number) => ActionResult;
}

// The next "Shelf N" after the highest one in use.
function nextName(shelves: readonly ShelfData[]): string {
  const numbers = shelves.map((shelf) => Number(/^Shelf (\d+)$/.exec(shelf.name)?.[1] ?? 0));
  return `Shelf ${Math.max(shelves.length, ...numbers) + 1}`;
}

const itemsLabel = (count: number) => (count === 0 ? "Empty" : String(count));

function ShelfSettings({ shelves, onCreate, onRename, onReorder, onDelete }: ShelfSettingsProps) {
  const [error, setError] = useState<AppError | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => ActionResult) => {
    setBusy(true);
    setError(await action());
    setBusy(false);
  };

  // Not `run`: saving a name must not lock the buttons while the field loses focus.
  const rename = async (shelf: ShelfData, name: string) => {
    const failure = await onRename(shelf.id, name, shelf.capacity);
    setError(failure);
    return failure ? failure.message : null;
  };

  const move = (index: number, delta: -1 | 1) =>
    run(() => onReorder(moveId(shelves.map((shelf) => shelf.id), index, delta)));

  return (
    <section className="add-book__section">
      <div className="settings-panel__heading-row">
        <h3 className="add-book__heading">Shelf Settings</h3>
        <Tooltip label="Add a shelf" align="end">
          <button
            type="button"
            className="settings-panel__add"
            aria-label="Add a shelf"
            disabled={busy}
            // Its length is set to fit the window once it is on screen.
            onClick={() => void run(() => onCreate(nextName(shelves), DEFAULT_SHELF_CAPACITY))}
          >
            <PiPlus />
          </button>
        </Tooltip>
      </div>

      <table className="settings-panel__table">
        <thead>
          <tr>
            <th scope="col">Shelf Number</th>
            <th scope="col">Items</th>
            <th scope="col" className="settings-panel__actions-head">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {shelves.map((shelf, index) => {
            const count = shelf.items.length;
            return (
              <tr key={shelf.id}>
                <td>
                  <ShelfNameInput name={shelf.name} onRename={(name) => rename(shelf, name)} />
                </td>
                <td>{itemsLabel(count)}</td>
                <td className="settings-panel__actions">
                  <Tooltip label="Move down" align="end">
                    <button
                      type="button"
                      aria-label={`Move ${shelf.name} down`}
                      disabled={index === shelves.length - 1 || busy}
                      onClick={() => void move(index, 1)}
                    >
                      <PiArrowDown />
                    </button>
                  </Tooltip>
                  <Tooltip label="Move up" align="end">
                    <button
                      type="button"
                      aria-label={`Move ${shelf.name} up`}
                      disabled={index === 0 || busy}
                      onClick={() => void move(index, -1)}
                    >
                      <PiArrowUp />
                    </button>
                  </Tooltip>
                  <Tooltip label={count > 0 ? "Move or remove its items first" : "Delete shelf"} align="end">
                    <button
                      type="button"
                      aria-label={`Delete ${shelf.name}`}
                      disabled={count > 0 || busy}
                      onClick={() => void run(() => onDelete(shelf.id))}
                    >
                      <PiTrash />
                    </button>
                  </Tooltip>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {error && (
        <p className="add-book__error" role="alert">
          {error.message}
        </p>
      )}
    </section>
  );
}

export default ShelfSettings;

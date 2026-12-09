import { useState, type CSSProperties, type DragEvent } from "react";

import "./Shelf.scss";

import Tooltip from "../../../global/components/tooltip/Tooltip";
import Decoration from "../../../decorations/components/Decoration";
import { canPlace, planSwap, type ShelfLayout } from "../../placement";
import type { BookSummary, ShelfData, ShelfItem } from "../../types";
import Book from "../book/Book";
import ShelfSpace from "../shelfSpace/ShelfSpace";

// The item being dragged. `span` is how many slots it covers. Only books exchange places.
export interface DragInfo {
  itemId: number;
  span: number;
  isBook: boolean;
}

interface ShelfProps {
  shelf: ShelfData;
  // Occupancy of every shelf, for checking an exchange with a book on another shelf.
  layouts: readonly ShelfLayout[];
  drag?: DragInfo | null;
  highlightedBookId?: number | null;
  // The shelf item that has just moved, for a short settle animation.
  movedItemId?: number | null;
  onEditBook?: (book: BookSummary) => void;
  onRemoveDecoration?: (item: ShelfItem) => void;
  onOpenBook?: (book: BookSummary, element: HTMLElement) => void;
  onDragStart?: (info: DragInfo) => void;
  onDragEnd?: () => void;
  onMove?: (itemId: number, shelfId: number, start: number) => void;
  onSwap?: (itemA: number, itemB: number) => void;
}

type ShelfStyles = CSSProperties & { "--capacity": number };

function Shelf({
  shelf,
  layouts,
  drag = null,
  highlightedBookId = null,
  movedItemId = null,
  onEditBook,
  onRemoveDecoration,
  onOpenBook,
  onDragStart,
  onDragEnd,
  onMove,
  onSwap,
}: ShelfProps) {
  const [hoverStart, setHoverStart] = useState<number | null>(null);
  const [swapOver, setSwapOver] = useState<number | null>(null);

  const positions = Array.from({ length: shelf.capacity }, (_, index) => index + 1);
  const styles: ShelfStyles = { "--capacity": shelf.capacity };

  const canStartAt = (start: number) =>
    !!drag && canPlace(shelf.capacity, shelf.items, drag.span, start, [drag.itemId]);

  const hoverState = (position: number): "ok" | "bad" | null => {
    if (!drag || hoverStart === null) return null;
    if (position < hoverStart || position >= hoverStart + drag.span) return null;
    return canStartAt(hoverStart) ? "ok" : "bad";
  };

  const clear = () => {
    setHoverStart(null);
    setSwapOver(null);
  };

  const handleSpaceOver = (position: number, event: DragEvent<HTMLDivElement>) => {
    if (!drag) return;
    setHoverStart(position);
    // Allowing the drop is what turns the cursor into "droppable"; invalid spots stay refused.
    if (canStartAt(position)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    }
  };

  const handleSpaceDrop = (position: number, event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const dragged = drag;
    clear();
    if (dragged && canStartAt(position)) onMove?.(dragged.itemId, shelf.id, position);
  };

  // Dropping on another item exchanges the two, which only books do and only when both fit.
  const canSwapWith = (dragged: DragInfo | null, target: ShelfItem) =>
    !!dragged && dragged.isBook && !!target.book && !!planSwap(layouts, dragged.itemId, target.id);

  const handleItemOver = (target: ShelfItem, event: DragEvent<HTMLDivElement>) => {
    if (!drag) return;
    setHoverStart(null);
    setSwapOver(target.id);
    if (canSwapWith(drag, target)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    }
  };

  const handleItemDrop = (target: ShelfItem, event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const dragged = drag;
    clear();
    if (dragged && canSwapWith(dragged, target)) onSwap?.(dragged.itemId, target.id);
  };

  const endDrag = () => {
    clear();
    onDragEnd?.();
  };

  return (
    <div
      className={`shelf${drag ? " shelf--dragging" : ""}`}
      style={styles}
      role="group"
      aria-label={shelf.name}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) clear();
      }}
    >
      {positions.map((position) => (
        <ShelfSpace
          key={position}
          position={position}
          isDropStart={canStartAt(position)}
          hover={hoverState(position)}
          onDragOver={handleSpaceOver}
          onDrop={handleSpaceDrop}
        />
      ))}

      {shelf.items.map((item) => {
        if (!item.book && !item.decoration) return null;
        const isDragged = drag?.itemId === item.id;
        const swapState = drag && !isDragged && swapOver === item.id ? (canSwapWith(drag, item) ? "ok" : "bad") : null;
        const className = [
          "shelf__item",
          isDragged && "shelf__item--dragged",
          swapState && `shelf__item--swap-${swapState}`,
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div
            key={item.id}
            className={className}
            style={{ gridColumn: `${item.start} / span ${item.span}` }}
            onDragOver={isDragged ? undefined : (event) => handleItemOver(item, event)}
            onDrop={isDragged ? undefined : (event) => handleItemDrop(item, event)}
          >
            {item.book ? (
              // Stays put while the book lifts, so the pointer cannot slip off it and flicker.
              <Tooltip
                label="Open"
                disabled={!!drag}
                className={`shelf__book${item.span > 1 ? " shelf__book--thick" : ""}`}
              >
                <Book
                  book={item.book}
                  itemId={item.id}
                  span={item.span}
                  isNew={item.book.id === highlightedBookId}
                  isMoved={item.id === movedItemId}
                  isDragging={isDragged}
                  onEdit={onEditBook}
                  onOpen={onOpenBook}
                  onDragStart={(info) => onDragStart?.({ ...info, isBook: true })}
                  onDragEnd={endDrag}
                />
              </Tooltip>
            ) : (
              <Decoration
                item={item}
                isMoved={item.id === movedItemId}
                isDragging={isDragged}
                onRemove={onRemoveDecoration}
                onDragStart={(info) => onDragStart?.({ ...info, isBook: false })}
                onDragEnd={endDrag}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default Shelf;

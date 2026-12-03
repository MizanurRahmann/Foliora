import type { DragEvent, KeyboardEvent, MouseEvent } from "react";

import "./Decoration.scss";

import type { MenuAnchor } from "../../shelf/components/book/Book";
import type { ShelfItem } from "../../shelf/types";
import { assetUrl } from "../assets";

interface DecorationProps {
  item: ShelfItem;
  isMoved?: boolean;
  isDragging?: boolean;
  onOpenMenu?: (item: ShelfItem, anchor: MenuAnchor) => void;
  onDragStart?: (info: { itemId: number; span: number }) => void;
  onDragEnd?: () => void;
}

// A decorative object standing on a shelf. Like a book it can be dragged, and its menu (right
// click, or the menu key) offers Move to… and Remove.
function Decoration({ item, isMoved = false, isDragging = false, onOpenMenu, onDragStart, onDragEnd }: DecorationProps) {
  const decoration = item.decoration;
  if (!decoration) return null;
  const url = assetUrl(decoration.assetKey);

  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    event.dataTransfer.setData("text/plain", `decoration:${decoration.id}`);
    event.dataTransfer.effectAllowed = "move";
    // Changing the page in the same tick can cancel the drag in some webviews.
    setTimeout(() => onDragStart?.({ itemId: item.id, span: item.span }), 0);
  };

  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    onOpenMenu?.(item, { x: event.clientX, y: event.clientY });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    onOpenMenu?.(item, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  };

  const className = ["decoration", isDragging && "decoration--dragging", isMoved && "decoration--moved"]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={className}
      draggable
      tabIndex={0}
      role="button"
      aria-label={decoration.name}
      aria-haspopup="menu"
      title={decoration.name}
      data-decoration-id={decoration.id}
      onDragStart={handleDragStart}
      onDragEnd={() => onDragEnd?.()}
      onContextMenu={handleContextMenu}
      onKeyDown={handleKeyDown}
    >
      {url ? (
        <img className="decoration__image" src={url} alt="" draggable={false} />
      ) : (
        // A catalog entry newer than this version of the app: still placed, shown as a plain block.
        <span className="decoration__placeholder">{decoration.name.charAt(0)}</span>
      )}
    </div>
  );
}

export default Decoration;

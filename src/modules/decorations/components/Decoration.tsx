import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type MouseEvent } from "react";

import "./Decoration.scss";

import Tooltip from "../../global/components/tooltip/Tooltip";
import type { ShelfItem } from "../../shelf/types";
import { decorationLook } from "../assets";

interface DecorationProps {
  item: ShelfItem;
  isMoved?: boolean;
  isDragging?: boolean;
  onRemove?: (item: ShelfItem) => void;
  onDragStart?: (info: { itemId: number; span: number }) => void;
  onDragEnd?: () => void;
}

// A decorative object standing on a shelf. Like a book it can be dragged. Pointing at it shows its
// name; right click (or the menu key) shows a "Remove Item" tooltip that removes it when clicked.
function Decoration({ item, isMoved = false, isDragging = false, onRemove, onDragStart, onDragEnd }: DecorationProps) {
  const [isRemoveOpen, setIsRemoveOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Clicking anywhere else (or pressing Escape) hides the tooltip. Another right click closes it too,
  // before that decoration opens its own.
  useEffect(() => {
    if (!isRemoveOpen) return;
    const hideUnlessOnIt = (event: Event) => {
      if (!(event.target as Element).closest?.(".tooltip__label--action")) setIsRemoveOpen(false);
    };
    const hideOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsRemoveOpen(false);
      rootRef.current?.focus();
    };
    const hide = () => setIsRemoveOpen(false);
    document.addEventListener("mousedown", hideUnlessOnIt, true);
    document.addEventListener("contextmenu", hideUnlessOnIt, true);
    document.addEventListener("keydown", hideOnEscape);
    window.addEventListener("blur", hide);
    return () => {
      document.removeEventListener("mousedown", hideUnlessOnIt, true);
      document.removeEventListener("contextmenu", hideUnlessOnIt, true);
      document.removeEventListener("keydown", hideOnEscape);
      window.removeEventListener("blur", hide);
    };
  }, [isRemoveOpen]);

  const decoration = item.decoration;
  if (!decoration) return null;
  const look = decorationLook(decoration.assetKey);
  const url = look?.url;

  const handleDragStart = (event: DragEvent<HTMLDivElement>) => {
    setIsRemoveOpen(false);
    event.dataTransfer.setData("text/plain", `decoration:${decoration.id}`);
    event.dataTransfer.effectAllowed = "move";
    // Changing the page in the same tick can cancel the drag in some webviews.
    setTimeout(() => onDragStart?.({ itemId: item.id, span: item.span }), 0);
  };

  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsRemoveOpen(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    setIsRemoveOpen(true);
  };

  const className = ["decoration", look?.overhang && "decoration--overhang", isDragging && "decoration--dragging", isMoved && "decoration--moved"]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={rootRef}
      className={className}
      style={look ? ({ "--sink": look.sink } as CSSProperties) : undefined}
      draggable
      tabIndex={0}
      role="button"
      aria-label={decoration.name}
      aria-haspopup="true"
      data-decoration-id={decoration.id}
      onDragStart={handleDragStart}
      onDragEnd={() => onDragEnd?.()}
      onContextMenu={handleContextMenu}
      onKeyDown={handleKeyDown}
    >
      {/* Hugs the picture, so the tooltip sits just above it. */}
      <Tooltip
        className="decoration__figure"
        label={isRemoveOpen ? "Remove Item" : decoration.name}
        color={isRemoveOpen ? "var(--danger)" : undefined}
        open={isRemoveOpen}
        onClick={
          isRemoveOpen
            ? () => {
                setIsRemoveOpen(false);
                onRemove?.(item);
              }
            : undefined
        }
      >
        {url ? (
          <img className="decoration__image" src={url} alt="" draggable={false} />
        ) : (
          // A catalog entry newer than this version of the app: still placed, shown as a plain block.
          <span className="decoration__placeholder">{decoration.name.charAt(0)}</span>
        )}
      </Tooltip>
    </div>
  );
}

export default Decoration;

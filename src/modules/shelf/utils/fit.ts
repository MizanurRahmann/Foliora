import { MAX_SHELF_CAPACITY, MIN_SHELF_CAPACITY } from "../constants";
import type { ShelfData } from "../types";

// How many whole slots fit across a shelf. The small allowance absorbs fractional pixel sizes.
export function fittingSlots(shelfWidth: number, slotWidth: number): number {
  const slots = Math.floor(shelfWidth / slotWidth + 0.01);
  return Math.min(MAX_SHELF_CAPACITY, Math.max(MIN_SHELF_CAPACITY, slots));
}

// Whether any shelf differs from what fitting would give it (src-tauri/src/shelves.rs `fit`).
export function needsFit(shelves: readonly ShelfData[], slots: number): boolean {
  return shelves.some(
    (shelf) => shelf.capacity !== Math.max(slots, ...shelf.items.map((item) => item.start + item.span - 1)),
  );
}

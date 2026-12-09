import { canPlace, type ShelfLayout } from "../placement";
import type { ShelfData, ShelfItem } from "../types";

export interface ShelfTargets {
  shelf: ShelfData;
  starts: number[];
}

export function layoutsOf(shelves: readonly ShelfData[]): ShelfLayout[] {
  return shelves.map((shelf) => ({
    id: shelf.id,
    capacity: shelf.capacity,
    items: shelf.items.map(({ id, start, span }) => ({ id, start, span })),
  }));
}

export function findItem(
  shelves: readonly ShelfData[],
  itemId: number,
): { shelf: ShelfData; item: ShelfItem } | null {
  for (const shelf of shelves) {
    const item = shelf.items.find((candidate) => candidate.id === itemId);
    if (item) return { shelf, item };
  }
  return null;
}

// Every start slot where a new item of `span` slots would fit, per shelf.
export function placeTargets(shelves: readonly ShelfData[], span: number): ShelfTargets[] {
  const targets: ShelfTargets[] = [];
  for (const shelf of shelves) {
    const starts: number[] = [];
    for (let start = 1; start + span - 1 <= shelf.capacity; start++) {
      if (canPlace(shelf.capacity, shelf.items, span, start)) starts.push(start);
    }
    if (starts.length > 0) targets.push({ shelf, starts });
  }
  return targets;
}

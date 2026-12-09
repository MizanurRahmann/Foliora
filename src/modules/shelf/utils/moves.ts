import type { ShelfLayout } from "../placement";
import type { ShelfData, ShelfItem } from "../types";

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

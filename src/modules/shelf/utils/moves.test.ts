import { describe, expect, it } from "vitest";

import type { ShelfData, ShelfItem } from "../types";
import { placeTargets } from "./moves";

const item = (id: number, start: number, span: number, isBook = true): ShelfItem => ({
  id,
  start,
  span,
  book: isBook ? ({ id, title: `Book ${id}` } as ShelfItem["book"]) : null,
  decoration: isBook ? null : { id, catalogId: 1, name: `Vase ${id}`, assetKey: "vase" },
});

const shelf = (id: number, capacity: number, items: ShelfItem[]): ShelfData => ({
  id,
  name: `Shelf ${id}`,
  capacity,
  sortOrder: id,
  items,
});

describe("placeTargets", () => {
  it("lists every start where a new item fits, skipping full shelves", () => {
    const shelves = [shelf(1, 3, [item(1, 2, 1)]), shelf(2, 4, [item(2, 2, 1, false)])];
    expect(placeTargets(shelves, 2).map((t) => [t.shelf.id, t.starts])).toEqual([[2, [3]]]);
    expect(placeTargets(shelves, 1).map((t) => [t.shelf.id, t.starts])).toEqual([
      [1, [1, 3]],
      [2, [1, 3, 4]],
    ]);
  });
});

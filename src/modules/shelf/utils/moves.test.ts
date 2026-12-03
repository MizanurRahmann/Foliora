import { describe, expect, it } from "vitest";

import type { ShelfData, ShelfItem } from "../types";
import { canMoveTo, itemName, moveTargets, placeTargets, swapPartners } from "./moves";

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

describe("moveTargets", () => {
  it("lists free starts and leaves out the current place and blocked slots", () => {
    const shelves = [shelf(1, 6, [item(1, 1, 1), item(2, 4, 2)])];
    expect(moveTargets(shelves, 1)).toEqual([{ shelf: shelves[0], starts: [2, 3, 6] }]);
  });

  it("lets a wide item overlap its own old place", () => {
    const shelves = [shelf(1, 6, [item(1, 2, 3)])];
    expect(moveTargets(shelves, 1)[0].starts).toEqual([1, 3, 4]);
  });

  it("skips shelves with no valid start and keeps shelf order", () => {
    const shelves = [
      shelf(1, 2, [item(1, 1, 2)]),
      shelf(2, 1, [item(2, 1, 1)]),
      shelf(3, 3, []),
    ];
    const targets = moveTargets(shelves, 1);
    expect(targets.map((t) => t.shelf.id)).toEqual([3]);
    expect(targets[0].starts).toEqual([1, 2]);
  });

  it("never offers space occupied by a decoration", () => {
    const shelves = [shelf(1, 5, [item(1, 1, 1), item(2, 3, 1, false)])];
    expect(moveTargets(shelves, 1)[0].starts).toEqual([2, 4, 5]);
  });

  it("is empty for an unknown item", () => {
    expect(moveTargets([shelf(1, 3, [])], 9)).toEqual([]);
  });
});

describe("canMoveTo", () => {
  const shelves = [shelf(1, 5, [item(1, 1, 2), item(2, 4, 1)])];
  it("checks bounds and overlaps", () => {
    const [s] = shelves;
    expect(canMoveTo(s, s.items[0], 2)).toBe(true);
    expect(canMoveTo(s, s.items[0], 3)).toBe(false);
    expect(canMoveTo(s, s.items[0], 5)).toBe(false);
    expect(canMoveTo(s, s.items[0], 0)).toBe(false);
  });
});

describe("swapPartners", () => {
  it("lists books across shelves but never decorations or the book itself", () => {
    const shelves = [
      shelf(1, 6, [item(1, 1, 1), item(2, 2, 1)]),
      shelf(2, 3, [item(3, 1, 1)]),
      shelf(3, 4, [item(5, 1, 1, false)]),
    ];
    expect(swapPartners(shelves, 1).map((p) => p.id)).toEqual([2, 3]);
  });

  it("excludes a partner that would not fit", () => {
    const shelves = [
      shelf(1, 3, [item(1, 1, 1), item(2, 2, 1)]),
      shelf(2, 3, [item(3, 1, 3)]),
    ];
    expect(swapPartners(shelves, 1).map((p) => p.id)).toEqual([2]);
  });
});

describe("decorations", () => {
  it("never exchange places, in either direction", () => {
    const shelves = [shelf(1, 6, [item(1, 1, 1), item(9, 3, 1, false)])];
    expect(swapPartners(shelves, 9)).toEqual([]);
    expect(swapPartners(shelves, 1).map((p) => p.id)).not.toContain(9);
  });

  it("can move to any free run long enough for them", () => {
    const shelves = [shelf(1, 6, [item(1, 1, 1), item(9, 3, 2, false)])];
    // The vase (slots 3-4) may slide one either way over its own old place, or go to 5-6.
    expect(moveTargets(shelves, 9)[0].starts).toEqual([2, 4, 5]);
  });

  it("are named by their decoration name", () => {
    expect(itemName(item(9, 1, 1, false))).toBe("Vase 9");
    expect(itemName(item(1, 1, 1))).toBe("Book 1");
  });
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

import { describe, expect, it } from "vitest";

import type { ShelfData } from "../types";
import { fittingSlots, needsFit } from "./fit";

const shelf = (capacity: number, items: { start: number; span: number }[] = []): ShelfData => ({
  id: 1,
  name: "S",
  capacity,
  sortOrder: 1,
  items: items.map((item, id) => ({ id, ...item, book: null, decoration: null })),
});

describe("fitting shelves to the window", () => {
  it("counts whole slots only", () => {
    expect(fittingSlots(1600, 40)).toBe(40);
    expect(fittingSlots(1639, 40)).toBe(40);
    expect(fittingSlots(0, 40)).toBe(1);
  });

  it("is settled once every shelf has the fitting number", () => {
    expect(needsFit([shelf(40)], 40)).toBe(false);
    expect(needsFit([shelf(42)], 40)).toBe(true);
  });

  it("is settled when a shelf stays longer to keep its items", () => {
    expect(needsFit([shelf(45, [{ start: 44, span: 2 }])], 40)).toBe(false);
  });
});

import { useLayoutEffect, type RefObject } from "react";

import type { ShelfData } from "../types";
import { fittingSlots, needsFit } from "../utils/fit";

// Keeps every shelf as many slots long as fit across the window. The slot width is read from a drawn
// shelf, so the stylesheet alone decides how wide a slot is.
export function useFitShelves(
  container: RefObject<HTMLElement | null>,
  shelves: readonly ShelfData[],
  fit: (slots: number) => unknown,
) {
  useLayoutEffect(() => {
    const measure = () => {
      const slotWidth = container.current?.querySelector<HTMLElement>(".shelf-space")?.getBoundingClientRect().width;
      const width = container.current?.clientWidth;
      if (!width || !slotWidth) return;
      const slots = fittingSlots(width, slotWidth);
      if (needsFit(shelves, slots)) void fit(slots);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });
}

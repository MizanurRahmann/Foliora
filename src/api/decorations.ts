import type { CatalogEntry, ShelfData } from "../modules/shelf/types";
import { call } from "./invoke";

export interface AddDecorationResult {
  decorationId: number;
  shelves: ShelfData[];
}

export const listCatalog = () => call<CatalogEntry[]>("list_catalog");

// Without a place, the decoration goes to the first free run of slots long enough for it.
export const addDecoration = (catalogId: number, at?: { shelfId: number; start: number }) =>
  call<AddDecorationResult>("add_decoration", {
    catalogId,
    shelfId: at?.shelfId ?? null,
    startSlot: at?.start ?? null,
  });

export const removeDecoration = (id: number) => call<ShelfData[]>("remove_decoration", { id });

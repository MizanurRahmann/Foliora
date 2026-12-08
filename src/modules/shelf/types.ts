import type { BookSize, Orientation } from "./placement";

export type CoverStyle = "BOTTOM_BAND" | "CENTER_LABEL" | "TOP_BAND" | "DOUBLE_STRIPE";
export type StorageMode = "COPY" | "LINK";

// Mirrors src-tauri/src/shelves.rs.
export interface BookSummary {
  id: number;
  title: string;
  author: string | null;
  pageCount: number;
  bookSize: BookSize;
  orientation: Orientation;
  coverStyle: CoverStyle;
  primaryColor: string;
  secondaryColor: string;
  fileStatus: "AVAILABLE" | "MISSING";
  lastReadPage: number;
  storageMode: StorageMode;
  fileSizeBytes: number;
  originalFileName: string;
  createdAt: string;
}

// Mirrors src-tauri/src/shelves.rs.
export interface DecorationSummary {
  id: number;
  catalogId: number;
  // The user's name for it, or else the catalog's.
  name: string;
  assetKey: string;
}

// Exactly one of `book` and `decoration` is set.
export interface ShelfItem {
  id: number;
  start: number;
  span: number;
  book: BookSummary | null;
  decoration: DecorationSummary | null;
}

// A decoration that can be added (src-tauri/src/decorations.rs).
export interface CatalogEntry {
  id: number;
  name: string;
  category: string;
  assetKey: string;
  defaultSpan: number;
}

export interface ShelfData {
  id: number;
  name: string;
  capacity: number;
  sortOrder: number;
  items: ShelfItem[];
}

// What the user can edit about a book (src-tauri/src/books.rs).
export interface BookFields {
  title: string;
  author: string | null;
  bookSize: BookSize;
  orientation: Orientation;
  coverStyle: CoverStyle;
  primaryColor: string;
  secondaryColor: string;
}

export interface AddBookRequest extends BookFields {
  sourcePath: string;
  storageMode: StorageMode;
}

export interface PdfInspection {
  title: string | null;
  author: string | null;
  pageCount: number;
  sizeBytes: number;
  hash: string;
  fileName: string;
  duplicateOf: { id: number; title: string } | null;
}

import type { ShelfData } from "../modules/shelf/types";
import { call } from "./invoke";

export type Theme = "light" | "dark" | "system";

// Mirrors src-tauri/src/settings.rs.
export interface Settings {
  theme: Theme;
  defaultBookSize: "A5" | "B5";
  defaultOrientation: "VERTICAL" | "HORIZONTAL";
  defaultStorageMode: "COPY" | "LINK";
}

// Keys as stored in app_settings.
export type SettingKey = "theme" | "default_book_size" | "default_orientation" | "default_storage_mode";

export interface BackupSummary {
  path: string;
  books: number;
  missing: number;
  sizeBytes: number;
}

export interface ImportResult {
  books: number;
  keptAt: string;
  shelves: ShelfData[];
}

export const getSettings = () => call<Settings>("get_settings");

export const setSetting = (key: SettingKey, value: string) => call<Settings>("set_setting", { key, value });

export const libraryLocation = () => call<string>("library_location");

export const openLibraryFolder = () => call<void>("open_library_folder");

export const exportBackup = (path: string) => call<BackupSummary>("export_backup", { path });

export const importBackup = (path: string) => call<ImportResult>("import_backup", { path });

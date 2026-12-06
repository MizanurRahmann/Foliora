import { open, save } from "@tauri-apps/plugin-dialog";

// Resolves to the chosen file's path, or null if the user cancelled.
export async function pickPdf(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  return typeof selected === "string" ? selected : null;
}

const BACKUP_FILTER = { name: "Foliora backup", extensions: ["zip"] };

// Where to write a backup; null if the user cancelled.
export async function pickBackupDestination(defaultName: string): Promise<string | null> {
  const path = await save({ defaultPath: defaultName, filters: [BACKUP_FILTER] });
  return path ?? null;
}

// A backup to restore; null if the user cancelled.
export async function pickBackupFile(): Promise<string | null> {
  const selected = await open({ multiple: false, directory: false, filters: [BACKUP_FILTER] });
  return typeof selected === "string" ? selected : null;
}

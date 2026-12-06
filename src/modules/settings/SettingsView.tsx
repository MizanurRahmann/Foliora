import { useEffect, useState } from "react";

import "./SettingsView.scss";

import { pickBackupDestination, pickBackupFile } from "../../api/dialog";
import { toAppError } from "../../api/error";
import {
  exportBackup,
  importBackup,
  libraryLocation,
  openLibraryFolder,
  type SettingKey,
  type Theme,
} from "../../api/settings";
import { formatBytes } from "../shelf/utils/format";
import { useSettings } from "./SettingsContext";

interface SettingsViewProps {
  // Called after a backup has replaced the library, so everything on screen is read again.
  onLibraryReplaced: () => void;
}

type Status = { kind: "ok" | "error" | "busy"; text: string } | null;

const THEMES: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Same as system" },
];

const backupName = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `foliora-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.zip`;
};

const countLabel = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function SettingsView({ onLibraryReplaced }: SettingsViewProps) {
  const { settings, update, reload } = useSettings();
  const [location, setLocation] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<Status>(null);
  const [importStatus, setImportStatus] = useState<Status>(null);
  // A chosen backup waiting for the user to confirm that it may replace the library.
  const [pendingRestore, setPendingRestore] = useState<string | null>(null);

  useEffect(() => {
    libraryLocation()
      .then(setLocation)
      .catch(() => setLocation(null));
  }, []);

  const change = async (key: SettingKey, value: string) => {
    const failure = await update(key, value);
    setSaveError(failure ? failure.message : null);
  };

  const handleOpenFolder = async () => {
    try {
      await openLibraryFolder();
      setFolderError(null);
    } catch (err) {
      setFolderError(toAppError(err).message);
    }
  };

  const handleExport = async () => {
    const path = await pickBackupDestination(backupName());
    if (!path) return;
    setExportStatus({ kind: "busy", text: "Saving the backup…" });
    try {
      const summary = await exportBackup(path);
      const parts = [countLabel(summary.books, "copied book", "copied books"), formatBytes(summary.sizeBytes)];
      const missing =
        summary.missing > 0
          ? ` ${countLabel(summary.missing, "copied book was", "copied books were")} missing and could not be included.`
          : "";
      setExportStatus({ kind: "ok", text: `Saved to ${summary.path} (${parts.join(", ")}).${missing}` });
    } catch (err) {
      setExportStatus({ kind: "error", text: toAppError(err).message });
    }
  };

  const handleChooseRestore = async () => {
    setImportStatus(null);
    const path = await pickBackupFile();
    if (path) setPendingRestore(path);
  };

  const handleRestore = async () => {
    if (!pendingRestore) return;
    const path = pendingRestore;
    setPendingRestore(null);
    setImportStatus({ kind: "busy", text: "Restoring…" });
    try {
      const result = await importBackup(path);
      await reload();
      onLibraryReplaced();
      setImportStatus({
        kind: "ok",
        text: `Restored ${countLabel(result.books, "book", "books")}. Your previous library was kept in ${result.keptAt}.`,
      });
    } catch (err) {
      setImportStatus({ kind: "error", text: toAppError(err).message });
    }
  };

  const isBusy = exportStatus?.kind === "busy" || importStatus?.kind === "busy";

  const renderStatus = (status: Status) =>
    status && (
      <p className={`settings__status settings__status--${status.kind}`} role={status.kind === "error" ? "alert" : "status"}>
        {status.text}
      </p>
    );

  return (
    <div className="settings">
      <h1>Settings</h1>

      <section className="settings__section" aria-labelledby="settings-appearance">
        <h2 id="settings-appearance">Appearance</h2>
        <div className="settings__choices" role="radiogroup" aria-label="Theme">
          {THEMES.map(({ value, label }) => (
            <label key={value} className={`settings__choice${settings.theme === value ? " settings__choice--on" : ""}`}>
              <input
                type="radio"
                name="theme"
                value={value}
                checked={settings.theme === value}
                onChange={() => void change("theme", value)}
              />
              {label}
            </label>
          ))}
        </div>
      </section>

      <section className="settings__section" aria-labelledby="settings-books">
        <h2 id="settings-books">New books</h2>
        <p className="settings__hint">Used to fill in the form when you add a book. You can still change them there.</p>
        <div className="settings__fields">
          <label>
            Size
            <select value={settings.defaultBookSize} onChange={(e) => void change("default_book_size", e.target.value)}>
              <option value="A5">A5</option>
              <option value="B5">B5</option>
            </select>
          </label>
          <label>
            Orientation
            <select
              value={settings.defaultOrientation}
              onChange={(e) => void change("default_orientation", e.target.value)}
            >
              <option value="VERTICAL">Standing</option>
              <option value="HORIZONTAL">Lying down</option>
            </select>
          </label>
          <label>
            Storage
            <select
              value={settings.defaultStorageMode}
              onChange={(e) => void change("default_storage_mode", e.target.value)}
            >
              <option value="COPY">Copy into Foliora</option>
              <option value="LINK">Link to the original file</option>
            </select>
          </label>
        </div>
        {saveError && (
          <p className="settings__status settings__status--error" role="alert">
            {saveError}
          </p>
        )}
      </section>

      <section className="settings__section" aria-labelledby="settings-folder">
        <h2 id="settings-folder">Library folder</h2>
        <p className="settings__hint">Books you copy into Foliora are kept here. Linked books stay where they are.</p>
        <div className="settings__row">
          <input className="settings__path" readOnly value={location ?? "Unknown"} aria-label="Library folder" />
          <button type="button" className="settings__button" onClick={() => void handleOpenFolder()}>
            Open folder
          </button>
        </div>
        {folderError && (
          <p className="settings__status settings__status--error" role="alert">
            {folderError}
          </p>
        )}
      </section>

      <section className="settings__section" aria-labelledby="settings-backup">
        <h2 id="settings-backup">Backup</h2>
        <p className="settings__hint">
          A backup is one .zip file with your shelves, books, decorations, settings and every copied PDF. Linked PDFs
          are not included; their locations are.
        </p>
        <div className="settings__row">
          <button type="button" className="settings__button" disabled={isBusy} onClick={() => void handleExport()}>
            Export backup…
          </button>
          <button type="button" className="settings__button" disabled={isBusy} onClick={() => void handleChooseRestore()}>
            Restore from backup…
          </button>
        </div>
        {renderStatus(exportStatus)}

        {pendingRestore && (
          <div className="settings__confirm" role="alertdialog" aria-label="Restore from backup">
            <p>
              Restoring replaces your shelves, books, decorations and settings with the ones in{" "}
              <strong>{pendingRestore}</strong>. Your current library is not deleted: it is kept in a folder next to it.
            </p>
            <div className="settings__row">
              <button type="button" className="settings__button settings__button--danger" onClick={() => void handleRestore()}>
                Replace my library
              </button>
              <button type="button" className="settings__button" onClick={() => setPendingRestore(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {renderStatus(importStatus)}
      </section>
    </div>
  );
}

export default SettingsView;

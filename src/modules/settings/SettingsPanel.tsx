import { useState } from "react";

import "../shelf/components/addBookPanel/AddBookPanel.scss";
import "./SettingsPanel.scss";

import { pickBackupDestination, pickBackupFile } from "../../api/dialog";
import { toAppError } from "../../api/error";
import { exportBackup, importBackup, type SettingKey, type Theme } from "../../api/settings";
import SidePanel from "../global/components/sidePanel/SidePanel";
import type { ActionResult } from "../shelf/hooks/useShelves";
import type { ShelfData } from "../shelf/types";
import { formatBytes } from "../shelf/utils/format";
import { useSettings } from "./SettingsContext";
import ShelfSettings from "./ShelfSettings";

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  shelves: ShelfData[];
  onCreateShelf: (name: string, capacity: number) => ActionResult;
  onRenameShelf: (id: number, name: string, capacity: number) => ActionResult;
  onReorderShelves: (ids: number[]) => ActionResult;
  onDeleteShelf: (id: number) => ActionResult;
  // Called after a backup has replaced the library, so everything on screen is read again.
  onLibraryReplaced: () => void;
}

type Status = { kind: "ok" | "error" | "busy"; text: string } | null;

const THEMES: { value: Theme; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System Default" },
];

const backupName = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `foliora-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.zip`;
};

const countLabel = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function SettingsPanel({
  isOpen,
  onClose,
  shelves,
  onCreateShelf,
  onRenameShelf,
  onReorderShelves,
  onDeleteShelf,
  onLibraryReplaced,
}: SettingsPanelProps) {
  const { settings, update, reload } = useSettings();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<Status>(null);
  const [importStatus, setImportStatus] = useState<Status>(null);
  // A chosen backup waiting for the user to confirm that it may replace the library.
  const [pendingRestore, setPendingRestore] = useState<string | null>(null);

  const change = async (key: SettingKey, value: string) => {
    const failure = await update(key, value);
    setSaveError(failure ? failure.message : null);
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
      <p
        className={`settings-panel__status settings-panel__status--${status.kind}`}
        role={status.kind === "error" ? "alert" : "status"}
      >
        {status.text}
      </p>
    );

  return (
    <SidePanel
      isOpen={isOpen}
      title="Settings"
      description="Choose how Foliora looks, back up your library and arrange your shelves."
      onClose={onClose}
    >
      <div className="add-book__form">
        <section className="add-book__section">
          <h3 className="add-book__heading">Appearance</h3>
          <div className="add-book__box">
            <div className="settings-panel__buttons" role="radiogroup" aria-label="Theme">
              {THEMES.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={settings.theme === value}
                  className={`settings-panel__choice${settings.theme === value ? " settings-panel__choice--on" : ""}`}
                  onClick={() => void change("theme", value)}
                >
                  {label}
                </button>
              ))}
            </div>
            {saveError && (
              <p className="add-book__error" role="alert">
                {saveError}
              </p>
            )}
          </div>
        </section>

        <section className="add-book__section">
          <h3 className="add-book__heading">Backup and Restore</h3>
          <div className="add-book__box">
            <p>Export your shelf to take backup or restore your backup</p>
            <div className="settings-panel__buttons">
              <button
                type="button"
                className="settings-panel__choice"
                disabled={isBusy}
                onClick={() => void handleExport()}
              >
                Export Backup
              </button>
              <button
                type="button"
                className="settings-panel__choice settings-panel__choice--solid"
                disabled={isBusy}
                onClick={() => void handleChooseRestore()}
              >
                Restore from Backup
              </button>
            </div>
            {renderStatus(exportStatus)}

            {pendingRestore && (
              <div className="add-book__warning" role="alertdialog" aria-label="Restore from backup">
                <p>
                  Restoring replaces your shelves, books, decorations and settings with the ones in{" "}
                  <strong>{pendingRestore}</strong>. Your current library is not deleted: it is kept in a folder next
                  to it.
                </p>
                <div className="settings-panel__buttons">
                  <button
                    type="button"
                    className="settings-panel__choice settings-panel__choice--danger"
                    onClick={() => void handleRestore()}
                  >
                    Replace my library
                  </button>
                  <button type="button" className="settings-panel__choice" onClick={() => setPendingRestore(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
            {renderStatus(importStatus)}
          </div>
        </section>

        <ShelfSettings
          shelves={shelves}
          onCreate={onCreateShelf}
          onRename={onRenameShelf}
          onReorder={onReorderShelves}
          onDelete={onDeleteShelf}
        />
      </div>
    </SidePanel>
  );
}

export default SettingsPanel;

import { useEffect, useRef, useState } from "react";
import { PiFilePdf, PiFileArrowUp, PiTrash } from "react-icons/pi";

import { pickPdf } from "../../../../api/dialog";
import { onFileDrag } from "../../../../api/fileDrop";
import { inspectPdf } from "../../../../api/books";
import { toAppError, type AppError } from "../../../../api/error";
import SidePanel from "../../../global/components/sidePanel/SidePanel";
import type { AddBookRequest, PdfInspection } from "../../types";
import { useSettings } from "../../../settings/SettingsContext";
import { formToFields, isFormValid, newBookForm, type BookForm } from "../../utils/bookForm";
import { formatBytes } from "../../utils/format";
import "./AddBookPanel.scss";
import BookFormFields from "./BookFormFields";

interface AddBookPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onAddBook: (request: AddBookRequest) => Promise<AppError | null>;
}

interface Chosen {
  path: string;
  info: PdfInspection;
}

function AddBookPanel({ isOpen, onClose, onAddBook }: AddBookPanelProps) {
  const { settings } = useSettings();
  const [chosen, setChosen] = useState<Chosen | null>(null);
  // Null until the user changes something, so the form follows the defaults from Settings.
  const [edited, setEdited] = useState<BookForm | null>(null);
  const [copyChoice, setCopyChoice] = useState<boolean | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Only the latest file read may fill in the form; closing or removing the file abandons it.
  const latestRead = useRef(0);

  const blank = () =>
    newBookForm(
      { title: null, fileName: "" },
      { bookSize: settings.defaultBookSize, orientation: settings.defaultOrientation },
    );
  const form = edited ?? blank();
  const copy = copyChoice ?? settings.defaultStorageMode === "COPY";

  const reset = () => {
    latestRead.current += 1;
    setChosen(null);
    setEdited(null);
    setCopyChoice(null);
    setIsDragOver(false);
    setError(null);
    setIsReading(false);
    setIsSaving(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const readFile = async (path: string) => {
    const read = ++latestRead.current;
    setError(null);
    setIsReading(true);
    try {
      const info = await inspectPdf(path);
      if (read !== latestRead.current) return;
      const fresh = newBookForm(info);
      setEdited((current) => {
        const base = current ?? blank();
        // A name typed before choosing the first file is kept; another file brings its own.
        const keepTyped = !chosen && base.title.trim() !== "";
        return { ...base, title: keepTyped ? base.title : fresh.title, author: keepTyped ? base.author : fresh.author };
      });
      setChosen({ path, info });
    } catch (err) {
      if (read === latestRead.current) setError(toAppError(err).message);
    } finally {
      if (read === latestRead.current) setIsReading(false);
    }
  };

  const handleChoose = async () => {
    try {
      const path = await pickPdf();
      if (path) await readFile(path);
    } catch (err) {
      setError(toAppError(err).message);
    }
  };

  const handleRemoveFile = () => {
    latestRead.current += 1;
    setChosen(null);
    setEdited({ ...form, title: "", author: "" });
    setError(null);
  };

  const readFileRef = useRef(readFile);
  readFileRef.current = readFile;

  // A PDF can be dropped anywhere on the window while the panel is open.
  useEffect(() => {
    if (!isOpen) return;
    return onFileDrag({
      onOver: setIsDragOver,
      onDrop: (paths) => {
        const pdf = paths.find((path) => /\.pdf$/i.test(path));
        if (pdf) void readFileRef.current(pdf);
        else if (paths.length) setError("Only PDF files can be added.");
      },
    });
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!chosen) return;
    setIsSaving(true);
    setError(null);
    const failure = await onAddBook({
      sourcePath: chosen.path,
      storageMode: copy ? "COPY" : "LINK",
      ...formToFields(form),
    });
    setIsSaving(false);
    if (failure) setError(failure.message);
    else handleClose();
  };

  return (
    <SidePanel
      isOpen={isOpen}
      title="Add New Book"
      description="Upload your books, to keep your books organized in one place."
      onClose={handleClose}
    >
      <form
        className="add-book__form"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSubmit();
        }}
      >
        <section className="add-book__section">
          <h3 className="add-book__heading">Upload Book</h3>
          <div className="add-book__box">
            <button
              type="button"
              className={`add-book__dropzone${isDragOver ? " add-book__dropzone--over" : ""}`}
              onClick={() => void handleChoose()}
              disabled={isReading}
            >
              <PiFileArrowUp aria-hidden="true" />
              <span className="add-book__dropzone-title">Click to upload a book or drag and drop</span>
              <span className="add-book__dropzone-hint">
                {isReading ? "Reading the PDF..." : "Supported format is .PDF"}
              </span>
            </button>

            {chosen && (
              <div className="add-book__file">
                <PiFilePdf className="add-book__file-icon" aria-hidden="true" />
                <div className="add-book__file-meta">
                  <span className="add-book__file-name">{chosen.info.fileName}</span>
                  <span className="add-book__file-size">{formatBytes(chosen.info.sizeBytes)} · Uploaded</span>
                </div>
                <button
                  type="button"
                  className="add-book__file-remove"
                  aria-label="Remove file"
                  onClick={handleRemoveFile}
                >
                  <PiTrash />
                </button>
              </div>
            )}

            {chosen?.info.duplicateOf && (
              <p className="add-book__warning" role="status">
                A book with the same content, &ldquo;{chosen.info.duplicateOf.title}&rdquo;, is already on your
                shelves. You can still add it again, or close this panel to cancel.
              </p>
            )}
          </div>
        </section>

        <BookFormFields
          form={form}
          pageCount={chosen?.info.pageCount ?? null}
          onChange={(patch) => {
            setError(null);
            setEdited({ ...form, ...patch });
          }}
        />

        <label className="add-book__check">
          <input type="checkbox" checked={copy} onChange={(e) => setCopyChoice(e.target.checked)} />
          Copy the book to the shelf&rsquo;s folder so it stays even if the original is deleted.
        </label>

        {error && (
          <p className="add-book__error" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="add-book__button add-book__button--primary add-book__button--submit"
          disabled={!chosen || !isFormValid(form) || isReading || isSaving}
        >
          {isSaving ? "Adding..." : "Add Book"}
        </button>
      </form>
    </SidePanel>
  );
}

export default AddBookPanel;

import { useEffect, useState } from "react";

import type { AppError } from "../../../../api/error";
import SidePanel from "../../../global/components/sidePanel/SidePanel";
import type { BookFields, BookSummary } from "../../types";
import { formFromBook, formToFields, isFormValid, type BookForm } from "../../utils/bookForm";
import "../addBookPanel/AddBookPanel.scss";
import BookFormFields from "../addBookPanel/BookFormFields";

interface EditBookPanelProps {
  isOpen: boolean;
  book: BookSummary | null;
  onClose: () => void;
  onSave: (id: number, fields: BookFields) => Promise<AppError | null>;
  // Asks to delete the book; the next panel confirms it.
  onDelete: (book: BookSummary) => void;
}

function EditBookPanel({ isOpen, book, onClose, onSave, onDelete }: EditBookPanelProps) {
  const [form, setForm] = useState<BookForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Start from the saved values each time the panel opens, so abandoned edits are not kept.
  const bookId = book?.id;
  useEffect(() => {
    if (isOpen && book) {
      setForm(formFromBook(book));
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, bookId]);

  const handleSave = async () => {
    if (!book || !form || !isFormValid(form) || isSaving) return;
    setIsSaving(true);
    const failure = await onSave(book.id, formToFields(form));
    setIsSaving(false);
    if (failure) setError(failure.message);
    else onClose();
  };

  return (
    <SidePanel isOpen={isOpen} title="Edit Book" description="Update your book's details and cover." onClose={onClose}>
      {book && form && (
        <form
          className="add-book__form"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
        >
          <BookFormFields
            form={form}
            pageCount={book.pageCount}
            onChange={(patch) => {
              setError(null);
              setForm({ ...form, ...patch });
            }}
          />
          {error && (
            <p className="add-book__error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="add-book__button add-book__button--primary add-book__button--submit"
            disabled={!isFormValid(form) || isSaving}
          >
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
          <button
            type="button"
            className="add-book__button add-book__button--delete"
            disabled={isSaving}
            onClick={() => onDelete(book)}
          >
            Delete Book
          </button>
        </form>
      )}
    </SidePanel>
  );
}

export default EditBookPanel;

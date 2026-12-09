import type { CSSProperties } from "react";

import type { BookSize } from "../../placement";
import type { CoverStyle } from "../../types";
import type { BookForm } from "../../utils/bookForm";
import "../book/Book.scss";
import Tooltip from "../../../global/components/tooltip/Tooltip";
import ColorField from "./ColorField";

interface BookFormFieldsProps {
  form: BookForm;
  // Null until a PDF has been chosen.
  pageCount: number | null;
  onChange: (patch: Partial<BookForm>) => void;
}

const COVER_STYLES: { value: CoverStyle; label: string }[] = [
  { value: "CENTER_LABEL", label: "Framed label" },
  { value: "BOTTOM_BAND", label: "Bottom band" },
  { value: "TOP_BAND", label: "Top band with diamond" },
  { value: "DOUBLE_STRIPE", label: "Double stripe" },
];

const BOOK_SIZES: BookSize[] = ["B5", "A5"];

function BookFormFields({ form, pageCount, onChange }: BookFormFieldsProps) {
  const colors = { "--primary": form.primaryColor, "--secondary": form.secondaryColor } as CSSProperties;

  return (
    <>
      <section className="add-book__section">
        <h3 className="add-book__heading">Basic Information</h3>
        <div className="add-book__box">
          <label className="add-book__field">
            Book Name
            <input type="text" value={form.title} maxLength={200} onChange={(e) => onChange({ title: e.target.value })} />
          </label>
          <div className="add-book__row">
            <label className="add-book__field">
              Author
              <input
                type="text"
                value={form.author}
                maxLength={200}
                onChange={(e) => onChange({ author: e.target.value })}
              />
            </label>
            <label className="add-book__field add-book__field--narrow">
              Pages
              <input type="text" value={pageCount ?? ""} readOnly />
            </label>
          </div>
        </div>
      </section>

      <section className="add-book__section">
        <h3 className="add-book__heading">Size &amp; Colour</h3>
        <div className="add-book__box">
          <div className="add-book__row">
            <label className="add-book__field add-book__field--narrow">
              Size
              <select value={form.bookSize} onChange={(e) => onChange({ bookSize: e.target.value as BookSize })}>
                {BOOK_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <ColorField
              label="Primary Colour"
              value={form.primaryColor}
              onChange={(hex) => onChange({ primaryColor: hex })}
            />
            <ColorField
              label="Secondary Colour"
              value={form.secondaryColor}
              onChange={(hex) => onChange({ secondaryColor: hex })}
            />
          </div>
        </div>
      </section>

      <section className="add-book__section">
        <h3 className="add-book__heading">Book Cover Style</h3>
        <div className="add-book__styles" role="radiogroup" aria-label="Book cover style" style={colors}>
          {COVER_STYLES.map((style) => {
            const selected = form.coverStyle === style.value;
            return (
              <Tooltip key={style.value} label="Select" disabled={selected}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={style.label}
                  className={`add-book__style${selected ? " add-book__style--selected" : ""}`}
                  onClick={() => onChange({ coverStyle: style.value })}
                >
                  {/* The same classes as a shelf spine, so the preview is exactly what is shelved. */}
                  <span className={`book book--${style.value.toLowerCase().replace(/_/g, "-")} book--preview`} />
                </button>
              </Tooltip>
            );
          })}
        </div>
      </section>
    </>
  );
}

export default BookFormFields;

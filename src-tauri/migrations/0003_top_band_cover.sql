-- Adds the TOP_BAND cover style. A CHECK cannot be altered in place, and rebuilding `books` would
-- cascade-delete its shelf_items, so only the column is replaced.
DROP TRIGGER books_touch;

ALTER TABLE books ADD COLUMN cover_style_next TEXT NOT NULL DEFAULT 'BOTTOM_BAND'
    CHECK (cover_style_next IN ('BOTTOM_BAND', 'CENTER_LABEL', 'TOP_BAND', 'DOUBLE_STRIPE'));
UPDATE books SET cover_style_next = cover_style;
ALTER TABLE books DROP COLUMN cover_style;
ALTER TABLE books RENAME COLUMN cover_style_next TO cover_style;

CREATE TRIGGER books_touch AFTER UPDATE ON books
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE books SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

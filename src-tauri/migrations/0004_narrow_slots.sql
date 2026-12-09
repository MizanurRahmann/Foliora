-- Slots become 2rem wide (they were 3.5rem), so shelves hold more of them. Lying books are gone.
-- The items already shelved are re-measured and re-placed afterwards, in src/db/reshelve.rs.

-- A CHECK cannot be altered in place, and rebuilding `shelves` would disturb shelf_items, so only the
-- capacity column is replaced. The triggers that read it are recreated around the swap.
DROP TRIGGER shelf_items_validate_insert;
DROP TRIGGER shelf_items_validate_update;
DROP TRIGGER shelves_validate_capacity;
DROP TRIGGER shelves_touch;

ALTER TABLE shelves ADD COLUMN capacity_next INTEGER NOT NULL DEFAULT 42
    CHECK (capacity_next BETWEEN 1 AND 100);
-- Shelves still at the old default grow to the new one; chosen capacities are kept.
UPDATE shelves SET capacity_next = CASE capacity WHEN 24 THEN 42 ELSE capacity END;
ALTER TABLE shelves DROP COLUMN capacity;
ALTER TABLE shelves RENAME COLUMN capacity_next TO capacity;

CREATE TRIGGER shelf_items_validate_insert
BEFORE INSERT ON shelf_items
BEGIN
    SELECT RAISE(ABORT, 'Item exceeds shelf capacity')
    WHERE NEW.start_slot + NEW.span_slots - 1 >
          (SELECT capacity FROM shelves WHERE id = NEW.shelf_id);

    SELECT RAISE(ABORT, 'Shelf position is occupied')
    WHERE EXISTS (
        SELECT 1 FROM shelf_items e
        WHERE e.shelf_id = NEW.shelf_id
          AND NEW.start_slot <= e.start_slot + e.span_slots - 1
          AND NEW.start_slot + NEW.span_slots - 1 >= e.start_slot
    );
END;

CREATE TRIGGER shelf_items_validate_update
BEFORE UPDATE OF shelf_id, start_slot, span_slots ON shelf_items
BEGIN
    SELECT RAISE(ABORT, 'Item exceeds shelf capacity')
    WHERE NEW.start_slot + NEW.span_slots - 1 >
          (SELECT capacity FROM shelves WHERE id = NEW.shelf_id);

    SELECT RAISE(ABORT, 'Shelf position is occupied')
    WHERE EXISTS (
        SELECT 1 FROM shelf_items e
        WHERE e.shelf_id = NEW.shelf_id
          AND e.id != OLD.id
          AND NEW.start_slot <= e.start_slot + e.span_slots - 1
          AND NEW.start_slot + NEW.span_slots - 1 >= e.start_slot
    );
END;

CREATE TRIGGER shelves_validate_capacity
BEFORE UPDATE OF capacity ON shelves
BEGIN
    SELECT RAISE(ABORT, 'Capacity is smaller than occupied space')
    WHERE EXISTS (
        SELECT 1 FROM shelf_items
        WHERE shelf_id = NEW.id
          AND start_slot + span_slots - 1 > NEW.capacity
    );
END;

CREATE TRIGGER shelves_touch AFTER UPDATE ON shelves
WHEN NEW.updated_at = OLD.updated_at
BEGIN
    UPDATE shelves SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

UPDATE decoration_catalog SET default_span = 3 WHERE asset_key IN ('clock', 'calendar', 'photo-frame');
UPDATE decoration_catalog SET default_span = 4 WHERE asset_key IN ('vase', 'globe');
UPDATE decoration_catalog SET default_span = 5 WHERE asset_key = 'plant';

UPDATE books SET orientation = 'VERTICAL' WHERE orientation <> 'VERTICAL';
DELETE FROM app_settings WHERE setting_key = 'default_orientation';

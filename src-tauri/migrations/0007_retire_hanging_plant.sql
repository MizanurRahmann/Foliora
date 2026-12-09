-- The hanging plant is set aside for now. It is retired rather than deleted, so bringing it back is
-- `UPDATE decoration_catalog SET is_active = 1 WHERE asset_key = 'hanging-plant'`. Any already on a
-- shelf are removed, which frees their places.
DELETE FROM decorations
WHERE catalog_id IN (SELECT id FROM decoration_catalog WHERE asset_key = 'hanging-plant');

UPDATE decoration_catalog SET is_active = 0 WHERE asset_key = 'hanging-plant';

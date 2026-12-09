-- The decorations are a fixed set, so their widths are settled here: the hanging plant is wider and the
-- spider plant narrower than first set. Items already shelved are re-placed afterwards, in
-- src/db/reshelve.rs, to the new widths.
UPDATE decoration_catalog SET default_span = 5 WHERE asset_key = 'hanging-plant';
UPDATE decoration_catalog SET default_span = 4 WHERE asset_key = 'spider-plant';

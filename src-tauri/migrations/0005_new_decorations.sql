-- Replaces the first set of decorations (vase, clock, calendar, plant, globe, photo frame) with the
-- picture-based ones in src/modules/decorations/assets.ts. Decorations already placed go with them,
-- and their shelf places are freed. asset_key names the picture there.
DELETE FROM decorations;
DELETE FROM decoration_catalog;

INSERT INTO decoration_catalog (name, category, asset_key, default_span) VALUES
    ('Hanging Plant',   'PLANT',      'hanging-plant',    4),
    ('Photo Frame 1',   'DECORATION', 'photo-frame-1',    3),
    ('Photo Frame 2',   'DECORATION', 'photo-frame-2',    3),
    ('Photo Frame 3',   'DECORATION', 'photo-frame-3',    3),
    ('Pink Pot Plant',  'PLANT',      'pink-pot-plant',   4),
    ('Spider Plant',    'PLANT',      'spider-plant',     5),
    ('Yellow Pot Plant', 'PLANT',     'yellow-pot-plant', 4);

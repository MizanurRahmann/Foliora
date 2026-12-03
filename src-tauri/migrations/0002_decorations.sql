-- The built-in decorative objects. The tables were created in 0001_init.sql. Entries are never
-- deleted: a retired one is set to is_active = 0 so decorations already placed keep working.
-- asset_key names the picture in src/modules/decorations/assets.
INSERT INTO decoration_catalog (name, category, asset_key, default_span) VALUES
    ('Classic Vase',   'DECORATION', 'vase',        2),
    ('Desk Clock',     'DECORATION', 'clock',       1),
    ('Paper Calendar', 'STATIONERY', 'calendar',    1),
    ('Indoor Plant',   'PLANT',      'plant',       2),
    ('Globe',          'DECORATION', 'globe',       2),
    ('Photo Frame',    'DECORATION', 'photo-frame', 1);

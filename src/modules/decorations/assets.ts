import calendar from "./assets/calendar.svg";
import clock from "./assets/clock.svg";
import globe from "./assets/globe.svg";
import photoFrame from "./assets/photo-frame.svg";
import plant from "./assets/plant.svg";
import vase from "./assets/vase.svg";

// Pictures for the catalog's asset keys (migrations/0002_decorations.sql).
const ASSETS: Record<string, string> = {
  vase,
  clock,
  calendar,
  plant,
  globe,
  "photo-frame": photoFrame,
};

// The picture for an asset key, or null for a key this version of the app does not know.
export const assetUrl = (key: string): string | null => ASSETS[key] ?? null;

import hangingPlant from "../../assets/images/hanging-plant.png";
import photoFrame1 from "../../assets/images/photo-frame-1.png";
import photoFrame2 from "../../assets/images/photo-frame-2.png";
import photoFrame3 from "../../assets/images/photo-frame-3.png";
import pinkPotPlant from "../../assets/images/pink-pot-plant.png";
import spiderPlant from "../../assets/images/spider-plant.png";
import yellowPotPlant from "../../assets/images/yellow-pot-plant.png";

// How a decoration is drawn. The set is fixed, so each one's position is settled here; how many slots
// it takes is in the catalog (src-tauri/migrations).
export interface DecorationLook {
  url: string;
  // How far below the shelf's floor the picture's bottom edge sits, as a CSS length. A negative
  // `bottom` in effect: it hides empty space under a pot so the pot rests on the board.
  sink: string;
  // Lets the picture hang past the floor over the board and the shelf below, instead of being cut off.
  overhang?: boolean;
}

// Keyed by the catalog's asset keys (migrations/0005_new_decorations.sql).
const LOOKS: Record<string, DecorationLook> = {
  "hanging-plant": { url: hangingPlant, sink: "0.8rem", overhang: true },
  "photo-frame-1": { url: photoFrame1, sink: "0" },
  "photo-frame-2": { url: photoFrame2, sink: "0" },
  "photo-frame-3": { url: photoFrame3, sink: "0" },
  "pink-pot-plant": { url: pinkPotPlant, sink: "0.8rem" },
  "spider-plant": { url: spiderPlant, sink: "0.8rem" },
  "yellow-pot-plant": { url: yellowPotPlant, sink: "1rem" },
};

// How to draw an asset key, or null for a key this version of the app does not know.
export const decorationLook = (key: string): DecorationLook | null => LOOKS[key] ?? null;

// The picture for an asset key, or null for a key this version of the app does not know.
export const assetUrl = (key: string): string | null => LOOKS[key]?.url ?? null;

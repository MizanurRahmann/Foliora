import "./Menu.scss";

import { BsJournalPlus } from "react-icons/bs";
import { TbBooks, TbPlant2, TbSettings } from "react-icons/tb";
import type { IconType } from "react-icons";

import brandLogo from "../../../../assets/images/brand-logo.png";

// The menu items that open a panel. Anything else on screen leaves the shelf as the current place.
export type MenuPanel = "addBook" | "decorations" | "settings";

interface MenuProps {
  activePanel: string | null;
  onShelf: () => void;
  onOpenPanel: (panel: MenuPanel) => void;
}

const PANEL_ITEMS: { panel: MenuPanel; label: string; Icon: IconType }[] = [
  { panel: "addBook", label: "Add Book", Icon: BsJournalPlus },
  { panel: "decorations", label: "Manage Decorative Items", Icon: TbPlant2 },
  { panel: "settings", label: "Settings", Icon: TbSettings },
];

function SideMenu({ activePanel, onShelf, onOpenPanel }: MenuProps) {
  const isMenuPanel = PANEL_ITEMS.some((item) => item.panel === activePanel);

  return (
    <>
      <img className="brand" src={brandLogo} alt="Foliora" draggable={false} />

      <div className="menu-items">
        <button
          type="button"
          className={`menu-item${isMenuPanel ? "" : " menu-item--active"}`}
          aria-label="Shelf"
          aria-current={isMenuPanel ? undefined : "page"}
          data-tooltip="Shelf"
          onClick={onShelf}
        >
          <TbBooks />
        </button>
        {PANEL_ITEMS.map(({ panel, label, Icon }) => (
          <button
            key={panel}
            type="button"
            className={`menu-item${activePanel === panel ? " menu-item--active" : ""}`}
            aria-label={label}
            data-tooltip={label}
            onClick={() => onOpenPanel(panel)}
          >
            <Icon />
          </button>
        ))}
      </div>
    </>
  );
}

export default SideMenu;

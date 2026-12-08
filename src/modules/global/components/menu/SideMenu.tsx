import "./Menu.scss";

import { BsJournalPlus } from "react-icons/bs";
import { TbCategory, TbHome, TbPlant2, TbSettings } from "react-icons/tb";

import brandLogo from "../../../../assets/images/brand-logo.png";

export type View = "home" | "shelves" | "settings";

interface MenuProps {
  view: View;
  onNavigate: (view: View) => void;
  onAddBook: () => void;
  onAddDecoration: () => void;
}

function SideMenu({ view, onNavigate, onAddBook, onAddDecoration }: MenuProps) {
  const itemClass = (target: View) => `menu-item${view === target ? " menu-item--active" : ""}`;

  return (
    <>
      <img className="brand" src={brandLogo} alt="Foliora" draggable={false} />

      <div className="menu-items">
        <button
          type="button"
          className={itemClass("home")}
          aria-label="Home"
          aria-current={view === "home" ? "page" : undefined}
          data-tooltip="Home"
          onClick={() => onNavigate("home")}
        >
          <TbHome />
        </button>
        <button
          type="button"
          className={itemClass("shelves")}
          aria-label="Manage Shelves"
          aria-current={view === "shelves" ? "page" : undefined}
          data-tooltip="Manage Shelves"
          onClick={() => onNavigate("shelves")}
        >
          <TbCategory />
        </button>
        <button
          type="button"
          className="menu-item"
          aria-label="Add New Book"
          data-tooltip="Add New Book"
          onClick={onAddBook}
        >
          <BsJournalPlus />
        </button>
        <button
          type="button"
          className="menu-item"
          aria-label="Add Decoration"
          data-tooltip="Add Decoration"
          onClick={onAddDecoration}
        >
          <TbPlant2 />
        </button>
        <button
          type="button"
          className={itemClass("settings")}
          aria-label="Settings"
          aria-current={view === "settings" ? "page" : undefined}
          data-tooltip="Settings"
          onClick={() => onNavigate("settings")}
        >
          <TbSettings />
        </button>
      </div>
    </>
  );
}

export default SideMenu;

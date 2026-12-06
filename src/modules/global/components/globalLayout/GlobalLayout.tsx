import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./GlobalLayout.scss";

import AddBookPanel from "../../../shelf/components/addBookPanel/AddBookPanel";
import type { MenuAnchor } from "../../../shelf/components/book/Book";
import BookContextMenu from "../../../shelf/components/bookContextMenu/BookContextMenu";
import BookProblemPanel, { type BookProblem } from "../../../shelf/components/bookPanels/BookProblemPanel";
import BookInfoPanel from "../../../shelf/components/bookPanels/BookInfoPanel";
import EditBookPanel from "../../../shelf/components/bookPanels/EditBookPanel";
import MoveItemPanel from "../../../shelf/components/bookPanels/MoveItemPanel";
import RemoveBookPanel from "../../../shelf/components/bookPanels/RemoveBookPanel";
import ManageShelves from "../../../shelf/components/manageShelves/ManageShelves";
import Shelf, { type DragInfo } from "../../../shelf/components/shelf/Shelf";
import ElementsPanel from "../../../decorations/components/ElementsPanel";
import SettingsView from "../../../settings/SettingsView";
import WelcomePage from "../../../welcome/WelcomePage";
import Reader from "../../../reader/Reader";
import { useShelves } from "../../../shelf/hooks/useShelves";
import type { AddBookRequest, BookSummary, CatalogEntry, ShelfData, ShelfItem } from "../../../shelf/types";
import { describePlacement, findBook, slotLabel } from "../../../shelf/utils/library";
import { findItem, layoutsOf } from "../../../shelf/utils/moves";
import { useActivePanel } from "../../hooks/useActivePanel";
import SideMenu, { type View } from "../menu/SideMenu";

type PanelId = "addBook" | "bookInfo" | "editBook" | "removeBook" | "moveItem" | "bookProblem" | "decorations";

const NOTICE_MS = 5000;
const MOVED_MS = 800;

interface Notice {
  // The book to highlight, if any.
  bookId: number | null;
  text: string;
  isError?: boolean;
}

// Where an item sits, for example "Shelf 2, slots 3–4".
function placeOf(shelves: readonly ShelfData[], itemId: number): string | null {
  const found = findItem(shelves, itemId);
  return found && `${found.shelf.name}, ${slotLabel(found.item.start, found.item.span)}`;
}

// The welcome page greets anyone who starts the app with no books, every time, until they add one.
// "undecided" lasts until the shelves first load.
type Welcome = "undecided" | "shown" | "done";

interface Reading {
  book: BookSummary;
  origin: HTMLElement;
}

function GlobalLayout() {
  const [view, setView] = useState<View>("home");
  const {
    shelves,
    status,
    loadError,
    reload,
    refresh,
    create,
    update,
    reorder,
    remove,
    addBook,
    editBook,
    deleteBook,
    relinkBook,
    moveItem,
    swapBooks,
    addDecoration,
    removeDecoration,
  } = useShelves();
  const { activePanel, openPanel, closePanel } = useActivePanel<PanelId>();

  // Kept after a panel closes so its content does not vanish mid-animation.
  const [selectedBookId, setSelectedBookId] = useState<number | null>(null);
  // The shelf item whose context menu is open: a book or a decoration.
  const [menu, setMenu] = useState<{ item: ShelfItem; anchor: MenuAnchor } | null>(null);
  const [movingItemId, setMovingItemId] = useState<number | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const menuOpenerRef = useRef<HTMLElement | null>(null);
  const [drag, setDrag] = useState<DragInfo | null>(null);
  const [movedItemId, setMovedItemId] = useState<number | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [problem, setProblem] = useState<BookProblem>("MISSING");
  const layouts = useMemo(() => layoutsOf(shelves), [shelves]);
  const [welcome, setWelcome] = useState<Welcome>("undecided");

  // Decided once, on the first load; later reloads (after a restore, say) never bring it back.
  // Set during render, not in an effect, so the loaded shelf is never painted before the welcome covers it.
  if (welcome === "undecided" && status !== "loading") {
    const hasBooks = shelves.some((shelf) => shelf.items.some((item) => item.book));
    setWelcome(status === "ready" && !hasBooks ? "shown" : "done");
  }

  const selectedBook = selectedBookId === null ? null : (findBook(shelves, selectedBookId)?.book ?? null);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (movedItemId === null) return;
    const timer = setTimeout(() => setMovedItemId(null), MOVED_MS);
    return () => clearTimeout(timer);
  }, [movedItemId]);

  const openItemMenu = (item: ShelfItem, anchor: MenuAnchor) => {
    menuOpenerRef.current = document.activeElement as HTMLElement | null;
    setMenu({ item, anchor });
  };

  const openBookMenu = (book: BookSummary, anchor: MenuAnchor) => {
    const found = findBook(shelves, book.id);
    if (found) openItemMenu(found.item, anchor);
  };

  const openMovePanel = (item: ShelfItem) => {
    setMovingItemId(item.id);
    openPanel("moveItem");
  };

  const closeBookMenu = () => {
    setMenu(null);
    menuOpenerRef.current?.focus();
  };

  const openBookPanel = (book: BookSummary, panel: PanelId) => {
    setSelectedBookId(book.id);
    openPanel(panel);
  };

  // A left click opens the book. One whose file is already known to be gone goes straight to the fix.
  const openReader = (book: BookSummary, origin: HTMLElement) => {
    if (reading) return;
    if (book.fileStatus === "MISSING") {
      setProblem("MISSING");
      openBookPanel(book, "bookProblem");
      return;
    }
    setMenu(null);
    setReading({ book, origin });
  };

  const handleReaderClosed = () => {
    setReading(null);
    void refresh();
  };

  const handleReaderUnavailable = (why: BookProblem) => {
    const book = reading?.book;
    setReading(null);
    void refresh();
    if (book) {
      setProblem(why);
      openBookPanel(book, "bookProblem");
    }
  };

  const showError = (text: string) => setNotice({ bookId: null, text, isError: true });

  const handleMove = async (itemId: number, shelfId: number, start: number) => {
    const found = findItem(shelves, itemId);
    const failure = await moveItem(itemId, shelfId, start);
    if (failure) {
      showError(failure.message);
      return failure;
    }
    // Shown only now that the backend has accepted the move.
    if (found) setMovedItemId(found.item.id);
    return null;
  };

  const handleSwap = async (itemA: number, itemB: number) => {
    const failure = await swapBooks(itemA, itemB);
    if (failure) {
      showError(failure.message);
      return failure;
    }
    setMovedItemId(itemA);
    return null;
  };

  const handleAddDecoration = async (entry: CatalogEntry, at?: { shelfId: number; start: number }) => {
    const outcome = await addDecoration(entry.id, at);
    if (outcome.error) return outcome.error;

    const placed = outcome.shelves
      .flatMap((shelf) => shelf.items)
      .find((item) => item.decoration?.id === outcome.decorationId);
    const place = placed ? placeOf(outcome.shelves, placed.id) : null;
    if (placed) setMovedItemId(placed.id);
    setNotice({ bookId: null, text: `Added ${entry.name} to ${place ?? "your shelves"}` });
    setView("home");
    return null;
  };

  const handleRemoveDecoration = async (item: ShelfItem) => {
    if (!item.decoration) return;
    const failure = await removeDecoration(item.decoration.id);
    if (failure) showError(failure.message);
    else setNotice({ bookId: null, text: `Removed ${item.decoration.name}` });
  };

  // Books can be read about, edited and removed with a confirmation; decorations just move or go.
  const menuItems = (item: ShelfItem) => {
    const { book } = item;
    if (!book) {
      return [
        { label: "Move to\u2026", onSelect: () => openMovePanel(item) },
        { label: "Remove", danger: true, onSelect: () => void handleRemoveDecoration(item) },
      ];
    }
    return [
      { label: "View details", onSelect: () => openBookPanel(book, "bookInfo") },
      { label: "Move to\u2026", onSelect: () => openMovePanel(item) },
      { label: "Edit", onSelect: () => openBookPanel(book, "editBook") },
      { label: "Remove", danger: true, onSelect: () => openBookPanel(book, "removeBook") },
    ];
  };

  const handleAddBook = async (request: AddBookRequest) => {
    const outcome = await addBook(request);
    if (outcome.error) return outcome.error;

    const place = describePlacement(outcome.shelves, outcome.bookId);
    setNotice({ bookId: outcome.bookId, text: `Added \u201C${request.title}\u201D to ${place ?? "your shelves"}` });
    setView("home");
    return null;
  };

  const renderContent = () => {
    if (status === "loading") return <p className="global-layout__message">Loading your shelves…</p>;

    if (status === "error") {
      return (
        <div className="global-layout__message" role="alert">
          <p>Could not load your shelves: {loadError?.message}</p>
          <button type="button" className="btn_primary" onClick={() => void reload()}>
            Try again
          </button>
        </div>
      );
    }

    if (view === "shelves") {
      return (
        <ManageShelves
          shelves={shelves}
          onCreate={create}
          onUpdate={update}
          onReorder={reorder}
          onDelete={remove}
        />
      );
    }

    if (view === "settings") return <SettingsView onLibraryReplaced={() => void reload()} />;

    if (shelves.length === 0) {
      return (
        <div className="global-layout__message">
          <p>You have no shelves yet.</p>
          <button type="button" className="btn_primary" onClick={() => setView("shelves")}>
            Manage shelves
          </button>
        </div>
      );
    }

    return shelves.map((shelf) => (
      <Shelf
        key={shelf.id}
        shelf={shelf}
        layouts={layouts}
        drag={drag}
        highlightedBookId={notice?.bookId ?? null}
        movedItemId={movedItemId}
        onOpenBookMenu={openBookMenu}
        onOpenDecorationMenu={openItemMenu}
        onOpenBook={openReader}
        onDragStart={setDrag}
        onDragEnd={() => setDrag(null)}
        onMove={(itemId, shelfId, start) => {
          setDrag(null);
          void handleMove(itemId, shelfId, start);
        }}
        onSwap={(a, b) => {
          setDrag(null);
          void handleSwap(a, b);
        }}
      />
    ));
  };

  return (
    <section
      className={`global-layout${welcome === "undecided" ? " global-layout--hidden" : ""}`}
      inert={welcome !== "done" || undefined}
    >
      <nav className="global-layout__side-menu">
        <SideMenu
          view={view}
          onNavigate={setView}
          onAddBook={() => openPanel("addBook")}
          onAddDecoration={() => openPanel("decorations")}
        />
      </nav>

      <div className="global-layout__inner">
        <div className="global-layout__bookshelf">{renderContent()}</div>
      </div>

      {notice && (
        <div
          className={`global-layout__toast${notice.isError ? " global-layout__toast--error" : ""}`}
          role={notice.isError ? "alert" : "status"}
        >
          {notice.text}
        </div>
      )}

      {menu && (
        <BookContextMenu
          x={menu.anchor.x}
          y={menu.anchor.y}
          onClose={closeBookMenu}
          items={menuItems(menu.item)}
        />
      )}

      <AddBookPanel isOpen={activePanel === "addBook"} onClose={closePanel} onAddBook={handleAddBook} />
      <BookInfoPanel
        isOpen={activePanel === "bookInfo"}
        book={selectedBook}
        onClose={closePanel}
        onRelink={relinkBook}
      />
      <EditBookPanel
        isOpen={activePanel === "editBook"}
        book={selectedBook}
        onClose={closePanel}
        onSave={editBook}
      />
      <MoveItemPanel
        isOpen={activePanel === "moveItem"}
        itemId={movingItemId}
        shelves={shelves}
        onClose={closePanel}
        onMove={handleMove}
        onSwap={handleSwap}
      />
      <ElementsPanel
        isOpen={activePanel === "decorations"}
        shelves={shelves}
        onClose={closePanel}
        onAdd={handleAddDecoration}
      />
      <BookProblemPanel
        isOpen={activePanel === "bookProblem"}
        book={selectedBook}
        problem={problem}
        onClose={closePanel}
        onRelink={relinkBook}
        onRemove={(book) => openBookPanel(book, "removeBook")}
      />
      <RemoveBookPanel
        isOpen={activePanel === "removeBook"}
        book={selectedBook}
        onClose={closePanel}
        onConfirm={deleteBook}
      />

      {/* Lives outside the layout, which stays inert beneath it until it has slid away. */}
      {welcome === "shown" && createPortal(<WelcomePage onDone={() => setWelcome("done")} />, document.body)}

      {reading && (
        <Reader
          book={reading.book}
          origin={reading.origin}
          onClose={handleReaderClosed}
          onUnavailable={handleReaderUnavailable}
        />
      )}
    </section>
  );
}

export default GlobalLayout;

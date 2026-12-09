//! Decorative objects: the built-in catalog, and placing or removing them on the shelves.

use rusqlite::{Connection, OptionalExtension, params};
use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::placement::{Slot, can_place, first_fit};
use crate::shelves;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CatalogEntry {
    pub id: i64,
    pub name: String,
    pub category: String,
    pub asset_key: String,
    pub default_span: i64,
}

/// The decorations a user can add: active catalog entries, in catalog order.
pub fn list_catalog(conn: &Connection) -> AppResult<Vec<CatalogEntry>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, category, asset_key, default_span FROM decoration_catalog
         WHERE is_active = 1 ORDER BY id",
    )?;
    let entries = stmt
        .query_map([], |r| {
            Ok(CatalogEntry {
                id: r.get(0)?,
                name: r.get(1)?,
                category: r.get(2)?,
                asset_key: r.get(3)?,
                default_span: r.get(4)?,
            })
        })?
        .collect::<Result<_, _>>()?;
    Ok(entries)
}

/// Adds a decoration from the catalog. With `at`, it goes exactly there; without, at the first
/// place it fits. Returns the new decoration's id. Nothing is saved unless it fits.
pub fn add(conn: &mut Connection, catalog_id: i64, at: Option<Slot>) -> AppResult<i64> {
    let span: i64 = conn
        .query_row(
            "SELECT default_span FROM decoration_catalog WHERE id = ?1 AND is_active = 1",
            [catalog_id],
            |r| r.get(0),
        )
        .optional()?
        .ok_or(AppError::NotFound("Decoration"))?;

    let layouts = shelves::layouts(conn)?;
    let slot = match at {
        Some(slot) => {
            let shelf = layouts
                .iter()
                .find(|shelf| shelf.id == slot.shelf_id)
                .ok_or(AppError::NotFound("Shelf"))?;
            if slot.start < 1 || slot.start + span - 1 > shelf.capacity {
                return Err(AppError::ExceedsCapacity);
            }
            if !can_place(shelf.capacity, &shelf.items, span, slot.start, &[]) {
                return Err(AppError::SlotOccupied);
            }
            slot
        }
        None => first_fit(&layouts, span).ok_or(AppError::NoSpace)?,
    };

    let tx = conn.transaction()?;
    tx.execute("INSERT INTO decorations (catalog_id) VALUES (?1)", [catalog_id])?;
    let decoration_id = tx.last_insert_rowid();
    tx.execute(
        "INSERT INTO shelf_items (shelf_id, decoration_id, start_slot, span_slots) VALUES (?1, ?2, ?3, ?4)",
        params![slot.shelf_id, decoration_id, slot.start, span],
    )?;
    tx.commit()?;
    Ok(decoration_id)
}

/// Removes a decoration; its placement goes with it and the space becomes free.
pub fn remove(conn: &Connection, decoration_id: i64) -> AppResult<()> {
    let removed = conn.execute("DELETE FROM decorations WHERE id = ?1", [decoration_id])?;
    if removed == 0 {
        return Err(AppError::NotFound("Decoration"));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;
    use crate::items::{move_item, swap_books};

    const VASE: i64 = 6; // Spider Plant, 4 slots
    const CLOCK: i64 = 2; // Photo Frame 1, 3 slots

    fn placement(conn: &Connection, decoration_id: i64) -> (i64, i64, i64, i64) {
        conn.query_row(
            "SELECT id, shelf_id, start_slot, span_slots FROM shelf_items WHERE decoration_id = ?1",
            [decoration_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
        )
        .unwrap()
    }

    fn count(conn: &Connection, table: &str) -> i64 {
        conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |r| r.get(0)).unwrap()
    }

    fn place_book(conn: &Connection, shelf: i64, start: i64, span: i64) -> i64 {
        conn.execute(
            "INSERT INTO books (title, page_count, file_size_bytes, file_path, original_file_name, file_hash,
                                storage_mode, primary_color, secondary_color)
             VALUES ('B', 10, 1, 'b', 'b', 'b', 'LINK', '#112233', '#aabbcc')",
            [],
        )
        .unwrap();
        let book = conn.last_insert_rowid();
        conn.execute(
            "INSERT INTO shelf_items (shelf_id, book_id, start_slot, span_slots) VALUES (?1, ?2, ?3, ?4)",
            params![shelf, book, start, span],
        )
        .unwrap();
        conn.last_insert_rowid()
    }

    #[test]
    fn lists_the_active_catalog() {
        let conn = open_in_memory().unwrap();
        let names: Vec<String> = list_catalog(&conn).unwrap().into_iter().map(|e| e.name).collect();
        // The hanging plant is retired, so it is not offered.
        assert_eq!(names.len(), 6);
        assert_eq!(names[0], "Photo Frame 1");

        conn.execute("UPDATE decoration_catalog SET is_active = 0 WHERE id = ?1", [CLOCK]).unwrap();
        assert!(list_catalog(&conn).unwrap().iter().all(|e| e.id != CLOCK));
    }

    #[test]
    fn adds_at_the_first_free_place_with_the_catalog_span() {
        let mut conn = open_in_memory().unwrap();
        place_book(&conn, 1, 1, 1);
        let id = add(&mut conn, VASE, None).unwrap();
        let (_, shelf, start, span) = placement(&conn, id);
        assert_eq!((shelf, start, span), (1, 2, 4));
    }

    #[test]
    fn adds_at_a_chosen_place() {
        let mut conn = open_in_memory().unwrap();
        let id = add(&mut conn, CLOCK, Some(Slot { shelf_id: 3, start: 7 })).unwrap();
        let (_, shelf, start, span) = placement(&conn, id);
        assert_eq!((shelf, start, span), (3, 7, 3));
    }

    #[test]
    fn cannot_be_put_over_a_book_or_another_decoration_or_past_the_end() {
        let mut conn = open_in_memory().unwrap();
        place_book(&conn, 1, 5, 1);
        add(&mut conn, VASE, Some(Slot { shelf_id: 1, start: 10 })).unwrap();
        let before = (count(&conn, "decorations"), count(&conn, "shelf_items"));

        let over_book = add(&mut conn, VASE, Some(Slot { shelf_id: 1, start: 4 })).unwrap_err();
        let over_vase = add(&mut conn, CLOCK, Some(Slot { shelf_id: 1, start: 11 })).unwrap_err();
        let past_end = add(&mut conn, VASE, Some(Slot { shelf_id: 1, start: 40 })).unwrap_err();
        assert_eq!(over_book.code(), "SLOT_OCCUPIED");
        assert_eq!(over_vase.code(), "SLOT_OCCUPIED");
        assert_eq!(past_end.code(), "EXCEEDS_CAPACITY");
        // A refused add leaves no orphan decoration behind.
        assert_eq!((count(&conn, "decorations"), count(&conn, "shelf_items")), before);
    }

    #[test]
    fn refuses_when_no_shelf_has_room() {
        let mut conn = open_in_memory().unwrap();
        conn.execute("UPDATE shelves SET capacity = 1", []).unwrap();
        let err = add(&mut conn, VASE, None).unwrap_err();
        assert_eq!(err.code(), "NO_SPACE");
        assert_eq!(count(&conn, "decorations"), 0);
    }

    #[test]
    fn refuses_an_unknown_or_retired_catalog_entry() {
        let mut conn = open_in_memory().unwrap();
        assert_eq!(add(&mut conn, 999, None).unwrap_err().code(), "NOT_FOUND");
        conn.execute("UPDATE decoration_catalog SET is_active = 0 WHERE id = ?1", [CLOCK]).unwrap();
        assert_eq!(add(&mut conn, CLOCK, None).unwrap_err().code(), "NOT_FOUND");
    }

    #[test]
    fn a_retired_entry_keeps_working_for_decorations_already_placed() {
        let mut conn = open_in_memory().unwrap();
        let id = add(&mut conn, CLOCK, None).unwrap();
        conn.execute("UPDATE decoration_catalog SET is_active = 0 WHERE id = ?1", [CLOCK]).unwrap();
        let shelves = shelves::list(&conn).unwrap();
        let decoration = shelves[0].items[0].decoration.as_ref().unwrap();
        assert_eq!((decoration.id, decoration.asset_key.as_str()), (id, "photo-frame-1"));
    }

    #[test]
    fn several_of_the_same_kind_are_independent() {
        let mut conn = open_in_memory().unwrap();
        let a = add(&mut conn, CLOCK, None).unwrap();
        let b = add(&mut conn, CLOCK, None).unwrap();
        assert_ne!(a, b);
        assert_ne!(placement(&conn, a).2, placement(&conn, b).2);
    }

    #[test]
    fn moves_with_the_shared_move_command_and_never_swaps() {
        let mut conn = open_in_memory().unwrap();
        let vase = add(&mut conn, VASE, None).unwrap();
        let (item, ..) = placement(&conn, vase);
        move_item(&mut conn, item, 2, 20).unwrap();
        let (_, shelf, start, _) = placement(&conn, vase);
        assert_eq!((shelf, start), (2, 20));

        let book = place_book(&conn, 2, 1, 2);
        assert_eq!(swap_books(&mut conn, item, book).unwrap_err().code(), "VALIDATION");
        assert_eq!(swap_books(&mut conn, book, item).unwrap_err().code(), "VALIDATION");
    }

    #[test]
    fn removing_frees_its_space() {
        let mut conn = open_in_memory().unwrap();
        let id = add(&mut conn, VASE, Some(Slot { shelf_id: 1, start: 1 })).unwrap();
        remove(&conn, id).unwrap();
        assert_eq!(count(&conn, "shelf_items"), 0);
        add(&mut conn, VASE, Some(Slot { shelf_id: 1, start: 1 })).unwrap();
        assert_eq!(remove(&conn, 999).unwrap_err().code(), "NOT_FOUND");
    }
}

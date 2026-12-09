//! Fits the items already on the shelves to new slot widths, as part of a migration.
//!
//! Each item stays on its shelf, in the same order and at the same slot where it can. Items are
//! pushed along only to avoid overlapping, and pulled back if that runs past the end. Any that no
//! longer fit their shelf go to the first free place, on a new shelf if need be.

use rusqlite::{Connection, params};

use crate::error::AppResult;
use crate::placement::{Placed, ShelfLayout, Slot, book_span, first_fit};

const NEW_SHELF_CAPACITY: i64 = 42;

struct Item {
    id: i64,
    shelf_id: i64,
    book_id: Option<i64>,
    decoration_id: Option<i64>,
    start: i64,
    span: i64,
    created_at: String,
}

pub fn run(conn: &Connection) -> AppResult<()> {
    let items = load(conn)?;
    let mut layouts = conn
        .prepare("SELECT id, capacity FROM shelves ORDER BY sort_order, id")?
        .query_map([], |r| Ok(ShelfLayout { id: r.get(0)?, capacity: r.get(1)?, items: Vec::new() }))?
        .collect::<Result<Vec<_>, _>>()?;
    conn.execute("DELETE FROM shelf_items", [])?;

    let mut homeless = Vec::new();
    for layout in &mut layouts {
        let mut here: Vec<&Item> = items.iter().filter(|item| item.shelf_id == layout.id).collect();
        // Keep as many, from the left, as the shelf can hold.
        let mut used = 0;
        let keep = here
            .iter()
            .take_while(|item| {
                used += item.span;
                used <= layout.capacity
            })
            .count();
        homeless.extend(here.split_off(keep));

        let mut starts = Vec::with_capacity(here.len());
        let mut free_from = 1;
        for item in &here {
            let start = item.start.max(free_from);
            starts.push(start);
            free_from = start + item.span;
        }
        let mut limit = layout.capacity + 1;
        for (start, item) in starts.iter_mut().zip(&here).rev() {
            *start = (*start).min(limit - item.span);
            limit = *start;
        }

        for (item, start) in here.into_iter().zip(starts) {
            insert(conn, item, Slot { shelf_id: layout.id, start })?;
            layout.items.push(Placed { id: item.id, start, span: item.span });
        }
    }

    for item in homeless {
        let slot = match first_fit(&layouts, item.span) {
            Some(slot) => slot,
            None => {
                let layout = add_shelf(conn, layouts.len() + 1)?;
                let slot = Slot { shelf_id: layout.id, start: 1 };
                layouts.push(layout);
                slot
            }
        };
        insert(conn, item, slot)?;
        if let Some(layout) = layouts.iter_mut().find(|layout| layout.id == slot.shelf_id) {
            layout.items.push(Placed { id: item.id, start: slot.start, span: item.span });
        }
    }
    Ok(())
}

/// Every placed item with the span it now needs, in shelf order.
fn load(conn: &Connection) -> AppResult<Vec<Item>> {
    let items = conn
        .prepare(
            "SELECT si.id, si.shelf_id, si.book_id, si.decoration_id, si.start_slot, si.created_at,
                    b.page_count, c.default_span
             FROM shelf_items si
             LEFT JOIN books b ON b.id = si.book_id
             LEFT JOIN decorations d ON d.id = si.decoration_id
             LEFT JOIN decoration_catalog c ON c.id = d.catalog_id
             ORDER BY si.shelf_id, si.start_slot",
        )?
        .query_map([], |r| {
            let pages: Option<i64> = r.get(6)?;
            let span = match pages {
                Some(pages) => book_span(u32::try_from(pages).unwrap_or(u32::MAX)),
                None => r.get(7)?,
            };
            Ok(Item {
                id: r.get(0)?,
                shelf_id: r.get(1)?,
                book_id: r.get(2)?,
                decoration_id: r.get(3)?,
                start: r.get(4)?,
                created_at: r.get(5)?,
                span,
            })
        })?
        .collect::<Result<_, _>>()?;
    Ok(items)
}

fn insert(conn: &Connection, item: &Item, slot: Slot) -> AppResult<()> {
    conn.execute(
        "INSERT INTO shelf_items (id, shelf_id, book_id, decoration_id, start_slot, span_slots, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![item.id, slot.shelf_id, item.book_id, item.decoration_id, slot.start, item.span, item.created_at],
    )?;
    Ok(())
}

fn add_shelf(conn: &Connection, number: usize) -> AppResult<ShelfLayout> {
    conn.execute(
        "INSERT INTO shelves (name, capacity, sort_order)
         VALUES (?1, ?2, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM shelves))",
        params![format!("Shelf {number}"), NEW_SHELF_CAPACITY],
    )?;
    Ok(ShelfLayout { id: conn.last_insert_rowid(), capacity: NEW_SHELF_CAPACITY, items: Vec::new() })
}

//! Sets up a library without opening the app, for `make migration` and `make seed`.
//!
//! It uses the same folder as the app, or the one in `FOLIORA_DATA_DIR`.

use std::path::PathBuf;

use lopdf::{Document, Object, Stream, dictionary};
use rusqlite::Connection;

use crate::books::{self, AddBookRequest, BookFields, CoverStyle, StorageMode};
use crate::placement::BookSize;
use crate::{db, decorations};

const APP_ID: &str = "com.mizanur.foliora";

/// Where the app keeps its database and copied books.
fn data_dir() -> Result<PathBuf, String> {
    if let Some(dir) = std::env::var_os("FOLIORA_DATA_DIR") {
        return Ok(PathBuf::from(dir));
    }
    let home = || std::env::var_os("HOME").map(PathBuf::from).ok_or("HOME is not set");
    let base = if cfg!(target_os = "windows") {
        std::env::var_os("APPDATA").map(PathBuf::from).ok_or("APPDATA is not set")?
    } else if cfg!(target_os = "macos") {
        home()?.join("Library/Application Support")
    } else {
        std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).unwrap_or(home()?.join(".local/share"))
    };
    Ok(base.join(APP_ID))
}

/// Opens the library in `dir`, which brings its database up to date.
fn open(dir: PathBuf) -> Result<(Connection, PathBuf), String> {
    std::fs::create_dir_all(&dir).map_err(|e| format!("Cannot create {}: {e}", dir.display()))?;
    let conn = db::open(&dir.join("foliora.db")).map_err(|e| e.to_string())?;
    Ok((conn, dir))
}

fn describe(conn: &Connection, dir: &std::path::Path) -> Result<String, String> {
    let health = db::health(conn).map_err(|e| e.to_string())?;
    let books: i64 = conn.query_row("SELECT COUNT(*) FROM books", [], |r| r.get(0)).map_err(|e| e.to_string())?;
    Ok(format!(
        "Library: {}\nSchema version {}, {} shelves, {} books.",
        dir.display(),
        health.schema_version,
        health.shelf_count,
        books
    ))
}

// Public-domain classics, so the shelves have something on them: (title, author, pages, style, colours).
const SAMPLE_BOOKS: &[(&str, &str, u32, CoverStyle, &str, &str)] = &[
    ("Pride and Prejudice", "Jane Austen", 432, CoverStyle::CenterLabel, "#527553", "#ffffff"),
    ("Moby-Dick", "Herman Melville", 635, CoverStyle::BottomBand, "#1d3557", "#f1faee"),
    ("Frankenstein", "Mary Shelley", 280, CoverStyle::TopBand, "#7a3b2e", "#ffffff"),
    ("Dracula", "Bram Stoker", 418, CoverStyle::DoubleStripe, "#3d2c5c", "#ffffff"),
    ("Alice's Adventures in Wonderland", "Lewis Carroll", 96, CoverStyle::CenterLabel, "#b5651d", "#fdf6e3"),
    ("The Odyssey", "Homer", 360, CoverStyle::BottomBand, "#2a6f77", "#ffffff"),
    ("Great Expectations", "Charles Dickens", 544, CoverStyle::TopBand, "#4a4a4a", "#f3f3f3"),
    ("Walden", "Henry David Thoreau", 224, CoverStyle::DoubleStripe, "#6b705c", "#ffffff"),
];

// Decorations to place, by their picture's key.
const SAMPLE_DECORATIONS: &[&str] = &["pink-pot-plant", "photo-frame-1", "spider-plant", "yellow-pot-plant"];

/// A PDF with `pages` blank pages and a title, enough for the app to open as a book.
fn write_pdf(path: &std::path::Path, title: &str, author: &str, pages: u32) -> Result<(), String> {
    let mut doc = Document::with_version("1.5");
    let pages_id = doc.new_object_id();
    let kids: Vec<Object> = (0..pages)
        .map(|index| {
            // Different text on every page, so two samples never hash alike.
            let text = format!("BT /F1 18 Tf 20 100 Td ({title} - page {}) Tj ET", index + 1).replace('\'', "");
            let content = doc.add_object(Stream::new(dictionary! {}, text.into_bytes()));
            doc.add_object(dictionary! {
                "Type" => "Page",
                "Parent" => pages_id,
                "Contents" => content,
                "MediaBox" => vec![0.into(), 0.into(), 300.into(), 200.into()],
            })
            .into()
        })
        .collect();
    doc.objects.insert(
        pages_id,
        Object::Dictionary(dictionary! { "Type" => "Pages", "Kids" => kids, "Count" => pages }),
    );
    let catalog = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
    doc.trailer.set("Root", catalog);
    let mut info = lopdf::Dictionary::new();
    info.set("Title", Object::string_literal(title));
    info.set("Author", Object::string_literal(author));
    let info_id = doc.add_object(info);
    doc.trailer.set("Info", info_id);
    doc.save(path).map(|_| ()).map_err(|e| format!("Cannot write {}: {e}", path.display()))
}

fn seed(dir: PathBuf) -> Result<String, String> {
    let (mut conn, dir) = open(dir)?;
    let existing: i64 = conn.query_row("SELECT COUNT(*) FROM books", [], |r| r.get(0)).map_err(|e| e.to_string())?;
    if existing > 0 {
        return Ok(format!("The library already has {existing} books, so nothing was added.\n{}", describe(&conn, &dir)?));
    }

    let books_dir = dir.join("books");
    let scratch = dir.join("seed-tmp");
    std::fs::create_dir_all(&scratch).map_err(|e| e.to_string())?;
    let result: Result<(), String> = (|| {
        for (index, (title, author, pages, style, primary, secondary)) in SAMPLE_BOOKS.iter().enumerate() {
            let path = scratch.join(format!("sample-{index}.pdf"));
            write_pdf(&path, title, author, *pages)?;
            let request = AddBookRequest {
                source_path: path.to_string_lossy().into_owned(),
                storage_mode: StorageMode::Copy,
                fields: BookFields {
                    title: (*title).into(),
                    author: Some((*author).into()),
                    book_size: BookSize::B5,
                    cover_style: *style,
                    primary_color: (*primary).into(),
                    secondary_color: (*secondary).into(),
                },
            };
            books::add(&mut conn, &books_dir, &request).map_err(|e| format!("{title}: {e}"))?;
        }
        for key in SAMPLE_DECORATIONS {
            let id: i64 = conn
                .query_row("SELECT id FROM decoration_catalog WHERE asset_key = ?1 AND is_active = 1", [key], |r| r.get(0))
                .map_err(|e| format!("{key}: {e}"))?;
            decorations::add(&mut conn, id, None).map_err(|e| format!("{key}: {e}"))?;
        }
        Ok(())
    })();
    let _ = std::fs::remove_dir_all(&scratch);
    result?;
    Ok(format!("Added {} sample books and {} decorations.\n{}", SAMPLE_BOOKS.len(), SAMPLE_DECORATIONS.len(), describe(&conn, &dir)?))
}

/// Runs a command: `migrate` or `seed`. Returns what to print.
pub fn run_cli(args: &[String]) -> Result<String, String> {
    match args.first().map(String::as_str) {
        Some("migrate") => {
            let (conn, dir) = open(data_dir()?)?;
            Ok(format!("The database is up to date.\n{}", describe(&conn, &dir)?))
        }
        Some("seed") => seed(data_dir()?),
        _ => Err("Usage: foliora-db <migrate|seed>".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::testutil::TempDir;

    fn count(dir: &std::path::Path, table: &str) -> i64 {
        let (conn, _) = open(dir.to_path_buf()).unwrap();
        conn.query_row(&format!("SELECT COUNT(*) FROM {table}"), [], |r| r.get(0)).unwrap()
    }

    #[test]
    fn seeding_fills_an_empty_library_once() {
        let temp = TempDir::new();
        let dir = temp.path().join("lib");

        let first = seed(dir.clone()).unwrap();
        assert!(first.starts_with("Added 8 sample books and 4 decorations"), "{first}");
        assert_eq!(count(&dir, "books"), 8);
        // Four decorations, and every item has a place on a shelf.
        assert_eq!(count(&dir, "shelf_items"), 12);
        assert_eq!(std::fs::read_dir(dir.join("books")).unwrap().count(), 8);
        assert!(!dir.join("seed-tmp").exists());

        let again = seed(dir.clone()).unwrap();
        assert!(again.contains("nothing was added"), "{again}");
        assert_eq!(count(&dir, "books"), 8);
    }

    #[test]
    fn migrating_creates_the_library_and_unknown_commands_are_refused() {
        let temp = TempDir::new();
        let dir = temp.path().join("fresh");
        let (conn, _) = open(dir.clone()).unwrap();
        assert_eq!(db::schema_version(&conn).unwrap(), db::SCHEMA_VERSION);
        assert!(run_cli(&["bogus".into()]).is_err());
        assert!(run_cli(&[]).is_err());
    }
}

//! Backup and restore: a zip archive holding a snapshot of the database and every PDF copied into
//! Foliora's folder. Linked PDFs stay where they are; the archive keeps their paths.

use std::fs::{self, File};
use std::io::{self, BufReader, BufWriter, Read, Write};
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

use crate::error::{AppError, AppResult};
use crate::{books, db, files};

const APP: &str = "Foliora";
const FORMAT: u32 = 1;
const MANIFEST: &str = "manifest.json";
const DB_ENTRY: &str = "foliora.db";
const BOOKS_PREFIX: &str = "books/";

/// Where the library lives: the app's data folder, its database, and the folder of copied PDFs.
#[derive(Debug, Clone)]
pub struct LibraryPaths {
    pub root: PathBuf,
    pub db: PathBuf,
    pub books: PathBuf,
}

impl LibraryPaths {
    pub fn new(root: PathBuf) -> Self {
        LibraryPaths { db: root.join("foliora.db"), books: root.join("books"), root }
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Manifest {
    app: String,
    format: u32,
    schema_version: u32,
    created_at: String,
    books: usize,
}

/// A consistent copy of the database and the list of copied PDFs, taken while the database is locked.
pub struct Snapshot {
    db_file: PathBuf,
    copies: Vec<String>,
    created_at: String,
}

impl Drop for Snapshot {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.db_file);
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupSummary {
    pub path: String,
    /// Copied PDFs in the archive.
    pub books: usize,
    /// Copied PDFs that could not be found and are not in the archive.
    pub missing: usize,
    pub size_bytes: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RestoreSummary {
    pub books: i64,
    /// Where the library that was replaced has been kept.
    pub kept_at: String,
}

fn invalid(reason: impl Into<String>) -> AppError {
    AppError::InvalidBackup(reason.into())
}

/// Copies the database with VACUUM INTO, which gives a clean, self-contained file even while the
/// database is in use. Quick: the PDFs are added afterwards, without holding the database.
pub fn snapshot(conn: &Connection, paths: &LibraryPaths) -> AppResult<Snapshot> {
    let db_file = paths.root.join(format!("backup-{}.db", Uuid::new_v4()));
    conn.execute("VACUUM INTO ?1", [db_file.to_string_lossy()])?;
    let mut copies: Vec<String> = books::file_refs(conn)?.into_iter().collect();
    copies.sort();
    let created_at = conn.query_row("SELECT strftime('%Y-%m-%dT%H:%M:%SZ', 'now')", [], |r| r.get(0))?;
    Ok(Snapshot { db_file, copies, created_at })
}

/// Writes the archive next to `dest` and renames it into place, so a failed export never leaves a
/// half-written file under the chosen name.
pub fn write_archive(snapshot: &Snapshot, paths: &LibraryPaths, dest: &Path) -> AppResult<BackupSummary> {
    let partial = dest.with_extension("zip.partial");
    let result = (|| -> AppResult<(usize, usize)> {
        let mut zip = ZipWriter::new(BufWriter::new(File::create(&partial)?));
        let deflate = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        // PDFs are already compressed; storing them is as small and much faster.
        let store = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
        let zip_err = |err: zip::result::ZipError| AppError::Io(err.to_string());

        let mut included = 0;
        let mut missing = 0;
        let mut present = Vec::new();
        for name in &snapshot.copies {
            match files::managed_path(&paths.books, name) {
                Ok(path) if path.is_file() => present.push((name, path)),
                _ => missing += 1,
            }
        }

        let manifest = Manifest {
            app: APP.into(),
            format: FORMAT,
            schema_version: db::SCHEMA_VERSION,
            created_at: snapshot.created_at.clone(),
            books: present.len(),
        };
        zip.start_file(MANIFEST, deflate).map_err(zip_err)?;
        zip.write_all(&serde_json::to_vec_pretty(&manifest).map_err(|e| AppError::Io(e.to_string()))?)?;

        zip.start_file(DB_ENTRY, deflate).map_err(zip_err)?;
        io::copy(&mut BufReader::new(File::open(&snapshot.db_file)?), &mut zip)?;

        for (name, path) in present {
            zip.start_file(format!("{BOOKS_PREFIX}{name}"), store).map_err(zip_err)?;
            io::copy(&mut BufReader::new(File::open(path)?), &mut zip)?;
            included += 1;
        }
        zip.finish().map_err(zip_err)?.flush()?;
        Ok((included, missing))
    })();

    match result {
        Ok((books, missing)) => {
            fs::rename(&partial, dest)?;
            Ok(BackupSummary {
                path: dest.to_string_lossy().into_owned(),
                books,
                missing,
                size_bytes: fs::metadata(dest)?.len(),
            })
        }
        Err(err) => {
            let _ = fs::remove_file(&partial);
            Err(err)
        }
    }
}

/// Snapshot and archive in one go; the command splits them so the database is not held while PDFs are zipped.
#[cfg(test)]
pub fn export(conn: &Connection, paths: &LibraryPaths, dest: &Path) -> AppResult<BackupSummary> {
    let snapshot = snapshot(conn, paths)?;
    write_archive(&snapshot, paths, dest)
}

/// Unpacks a backup into `stage`, refusing anything that is not exactly what an export writes.
fn unpack(archive: &Path, stage: &Path) -> AppResult<()> {
    let file = File::open(archive)?;
    let mut zip = ZipArchive::new(BufReader::new(file)).map_err(|_| invalid("The file is not a zip archive"))?;

    {
        let mut entry = zip.by_name(MANIFEST).map_err(|_| invalid("The archive is not a Foliora backup"))?;
        let mut text = String::new();
        entry.read_to_string(&mut text).map_err(|_| invalid("The backup's description cannot be read"))?;
        let manifest: Manifest =
            serde_json::from_str(&text).map_err(|_| invalid("The backup's description cannot be read"))?;
        if manifest.app != APP {
            return Err(invalid("The archive is not a Foliora backup"));
        }
        if manifest.format > FORMAT {
            return Err(invalid("The backup was made by a newer version of Foliora"));
        }
    }

    let books_dir = stage.join("books");
    fs::create_dir_all(&books_dir)?;
    let mut has_db = false;
    for index in 0..zip.len() {
        let mut entry = zip.by_index(index).map_err(|_| invalid("The archive is damaged"))?;
        let name = entry.name().map_err(|_| invalid("The archive is damaged"))?.into_owned();
        if entry.is_dir() || name == MANIFEST {
            continue;
        }
        // Only names an export writes are accepted; anything else (such as a path that climbs out
        // with "..") is refused rather than skipped.
        let target = if name == DB_ENTRY {
            has_db = true;
            stage.join(DB_ENTRY)
        } else if let Some(pdf) = name.strip_prefix(BOOKS_PREFIX) {
            files::managed_path(&books_dir, pdf).map_err(|_| invalid(format!("Unexpected file in the backup: {name}")))?
        } else {
            return Err(invalid(format!("Unexpected file in the backup: {name}")));
        };
        let mut out = BufWriter::new(File::create(&target)?);
        io::copy(&mut entry, &mut out).map_err(|_| invalid("The archive is damaged"))?;
        out.flush()?;
    }
    if !has_db {
        return Err(invalid("The backup has no library database"));
    }
    Ok(())
}

/// Checks the unpacked database and brings an older one up to the current schema.
fn check_staged_db(path: &Path) -> AppResult<()> {
    let mut conn = Connection::open(path).map_err(|_| invalid("The backup's database cannot be opened"))?;
    let integrity: String = conn
        .query_row("PRAGMA integrity_check", [], |r| r.get(0))
        .map_err(|_| invalid("The backup's database is damaged"))?;
    if integrity != "ok" {
        return Err(invalid("The backup's database is damaged"));
    }
    db::migrate(&mut conn, None)?;
    conn.query_row("SELECT COUNT(*) FROM shelves", [], |r| r.get::<_, i64>(0))
        .map_err(|_| invalid("The backup's database is not a Foliora library"))?;
    Ok(())
}

fn remove_db_files(db: &Path) {
    for suffix in ["", "-wal", "-shm"] {
        let _ = fs::remove_file(format!("{}{suffix}", db.to_string_lossy()));
    }
}

/// Moves a directory, or copies it when a rename is not possible.
fn move_dir(from: &Path, to: &Path) -> io::Result<()> {
    if fs::rename(from, to).is_ok() {
        return Ok(());
    }
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        fs::copy(entry.path(), to.join(entry.file_name()))?;
    }
    fs::remove_dir_all(from)
}

/// Replaces the library with a backup. `conn` is swapped for a connection to the restored database.
///
/// Nothing is touched until the backup has been unpacked and checked. The library it replaces is
/// kept, not deleted, in a `before-restore-…` folder next to it; if putting the backup in place
/// fails, that library is put back.
pub fn restore(conn: &mut Connection, paths: &LibraryPaths, archive: &Path) -> AppResult<RestoreSummary> {
    let stage = paths.root.join(format!("restore-{}", Uuid::new_v4()));
    let staged = (|| {
        unpack(archive, &stage)?;
        check_staged_db(&stage.join(DB_ENTRY))
    })();
    if let Err(err) = staged {
        let _ = fs::remove_dir_all(&stage);
        return Err(err);
    }

    // Keep the current library.
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    let kept = paths.root.join(format!("before-restore-{stamp}"));
    fs::create_dir_all(&kept)?;
    conn.execute("VACUUM INTO ?1", [kept.join(DB_ENTRY).to_string_lossy()])?;
    if paths.books.exists() {
        move_dir(&paths.books, &kept.join("books"))?;
    }

    // Swap the files. The old connection is closed first so the database file can be replaced.
    drop(std::mem::replace(conn, Connection::open_in_memory()?));
    let swapped = (|| -> AppResult<Connection> {
        remove_db_files(&paths.db);
        fs::rename(stage.join(DB_ENTRY), &paths.db)?;
        move_dir(&stage.join("books"), &paths.books)?;
        db::open(&paths.db)
    })();

    let restored = match swapped {
        Ok(restored) => restored,
        Err(err) => {
            // Put the old library back.
            remove_db_files(&paths.db);
            let _ = fs::remove_dir_all(&paths.books);
            let _ = fs::copy(kept.join(DB_ENTRY), &paths.db);
            if kept.join("books").exists() {
                let _ = move_dir(&kept.join("books"), &paths.books);
            }
            if let Ok(old) = db::open(&paths.db) {
                *conn = old;
            }
            let _ = fs::remove_dir_all(&stage);
            return Err(err);
        }
    };
    *conn = restored;
    let _ = fs::remove_dir_all(&stage);

    // Linked PDFs keep their absolute paths; check whether they are still there on this machine.
    books::refresh_status(conn, &paths.books)?;
    let book_count = conn.query_row("SELECT COUNT(*) FROM books", [], |r| r.get(0))?;
    Ok(RestoreSummary { books: book_count, kept_at: kept.to_string_lossy().into_owned() })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::books::{AddBookRequest, BookFields, CoverStyle, StorageMode};
    use crate::placement::{BookSize, Orientation, Slot};
    use crate::testutil::{TempDir, make_pdf};
    use crate::{decorations, settings, shelves};

    struct Library {
        _dir: TempDir,
        paths: LibraryPaths,
        conn: Connection,
    }

    fn library(dir: TempDir) -> Library {
        let paths = LibraryPaths::new(dir.path().join("app"));
        fs::create_dir_all(&paths.root).unwrap();
        let conn = db::open(&paths.db).unwrap();
        Library { _dir: dir, paths, conn }
    }

    fn add_book(lib: &mut Library, source: &Path, mode: StorageMode, title: &str) -> i64 {
        let request = AddBookRequest {
            source_path: source.to_string_lossy().into_owned(),
            storage_mode: mode,
            fields: BookFields {
                title: title.into(),
                author: Some("Someone".into()),
                book_size: BookSize::A5,
                orientation: Orientation::Vertical,
                cover_style: CoverStyle::CenterLabel,
                primary_color: "#112233".into(),
                secondary_color: "#aabbcc".into(),
            },
        };
        books::add(&mut lib.conn, &lib.paths.books, &request).unwrap()
    }

    /// A library with a renamed shelf, a copied and a linked book, a decoration and a setting.
    fn filled(sources: &TempDir) -> Library {
        let mut lib = library(TempDir::new());
        shelves::update(&lib.conn, 1, "Favourites", 20).unwrap();
        let copied = make_pdf(sources.path(), "copied.pdf", 12, Some("Copied"), None);
        let linked = make_pdf(sources.path(), "linked.pdf", 30, Some("Linked"), None);
        add_book(&mut lib, &copied, StorageMode::Copy, "Copied");
        let linked_id = add_book(&mut lib, &linked, StorageMode::Link, "Linked");
        lib.conn
            .execute("UPDATE books SET last_read_page = 9 WHERE id = ?1", [linked_id])
            .unwrap();
        decorations::add(&mut lib.conn, 1, Some(Slot { shelf_id: 2, start: 4 })).unwrap();
        settings::set(&lib.conn, "theme", "dark").unwrap();
        lib
    }

    fn library_json(conn: &Connection) -> serde_json::Value {
        serde_json::json!({
            "shelves": shelves::list(conn).unwrap(),
            "settings": settings::get(conn).unwrap(),
            "files": conn.prepare("SELECT file_path, file_hash, storage_mode FROM books ORDER BY id").unwrap()
                .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))
                .unwrap().map(Result::unwrap).collect::<Vec<_>>(),
        })
    }

    fn managed_bytes(lib: &Library) -> Vec<(String, Vec<u8>)> {
        let mut out: Vec<(String, Vec<u8>)> = fs::read_dir(&lib.paths.books)
            .map(|entries| {
                entries
                    .flatten()
                    .map(|e| (e.file_name().to_string_lossy().into_owned(), fs::read(e.path()).unwrap()))
                    .collect()
            })
            .unwrap_or_default();
        out.sort();
        out
    }

    #[test]
    fn export_wipe_and_import_restore_an_identical_library() {
        let sources = TempDir::new();
        let original = filled(&sources);
        let out = TempDir::new();
        let archive = out.path().join("backup.zip");
        let summary = export(&original.conn, &original.paths, &archive).unwrap();
        assert_eq!((summary.books, summary.missing), (1, 0));
        assert!(summary.size_bytes > 0);
        // No snapshot or partial file is left behind.
        assert!(fs::read_dir(&original.paths.root).unwrap().flatten().all(|e| !e.file_name().to_string_lossy().starts_with("backup-")));
        assert!(!out.path().join("backup.zip.partial").exists());

        // A fresh, empty library on another "machine".
        let mut fresh = library(TempDir::new());
        let restored = restore(&mut fresh.conn, &fresh.paths, &archive).unwrap();
        assert_eq!(restored.books, 2);

        assert_eq!(library_json(&fresh.conn), library_json(&original.conn));
        assert_eq!(managed_bytes(&fresh), managed_bytes(&original));
        // Restoring kept the empty library it replaced.
        assert!(Path::new(&restored.kept_at).join("foliora.db").is_file());
    }

    #[test]
    fn linked_books_are_rechecked_after_a_restore() {
        let sources = TempDir::new();
        let original = filled(&sources);
        let out = TempDir::new();
        let archive = out.path().join("backup.zip");
        export(&original.conn, &original.paths, &archive).unwrap();

        // The linked PDF is not on the machine the backup is restored to.
        fs::remove_file(sources.path().join("linked.pdf")).unwrap();
        let mut fresh = library(TempDir::new());
        restore(&mut fresh.conn, &fresh.paths, &archive).unwrap();
        let status: Vec<(String, String)> = fresh
            .conn
            .prepare("SELECT title, file_status FROM books ORDER BY id")
            .unwrap()
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))
            .unwrap()
            .map(Result::unwrap)
            .collect();
        assert_eq!(status, [("Copied".into(), "AVAILABLE".into()), ("Linked".into(), "MISSING".into())]);
    }

    #[test]
    fn a_missing_copy_is_reported_not_fatal() {
        let sources = TempDir::new();
        let original = filled(&sources);
        for entry in fs::read_dir(&original.paths.books).unwrap().flatten() {
            fs::remove_file(entry.path()).unwrap();
        }
        let out = TempDir::new();
        let summary = export(&original.conn, &original.paths, &out.path().join("b.zip")).unwrap();
        assert_eq!((summary.books, summary.missing), (0, 1));
    }

    fn write_zip(path: &Path, entries: &[(&str, &[u8])]) {
        let mut zip = ZipWriter::new(File::create(path).unwrap());
        for (name, bytes) in entries {
            zip.start_file(*name, SimpleFileOptions::default()).unwrap();
            zip.write_all(bytes).unwrap();
        }
        zip.finish().unwrap();
    }

    fn manifest(format: u32) -> Vec<u8> {
        serde_json::to_vec(&Manifest { app: APP.into(), format, schema_version: 2, created_at: "x".into(), books: 0 }).unwrap()
    }

    /// A refused restore leaves the current library exactly as it was, and nothing behind.
    fn assert_refused(archive: &Path, code: &str) {
        let sources = TempDir::new();
        let mut lib = filled(&sources);
        let before = (library_json(&lib.conn), managed_bytes(&lib));
        let err = restore(&mut lib.conn, &lib.paths, archive).unwrap_err();
        assert_eq!(err.code(), code, "{err}");
        assert_eq!((library_json(&lib.conn), managed_bytes(&lib)), before);
        let leftovers: Vec<String> = fs::read_dir(&lib.paths.root)
            .unwrap()
            .flatten()
            .map(|e| e.file_name().to_string_lossy().into_owned())
            .filter(|n| n.starts_with("restore-") || n.starts_with("before-restore-"))
            .collect();
        assert!(leftovers.is_empty(), "{leftovers:?}");
    }

    #[test]
    fn refuses_a_file_that_is_not_a_zip() {
        let dir = TempDir::new();
        let path = dir.path().join("not.zip");
        fs::write(&path, b"hello").unwrap();
        assert_refused(&path, "INVALID_BACKUP");
    }

    #[test]
    fn refuses_a_zip_that_is_not_a_foliora_backup() {
        let dir = TempDir::new();
        let path = dir.path().join("other.zip");
        write_zip(&path, &[("readme.txt", b"hi")]);
        assert_refused(&path, "INVALID_BACKUP");
    }

    #[test]
    fn refuses_a_backup_without_a_database_or_from_a_newer_format() {
        let dir = TempDir::new();
        let no_db = dir.path().join("no-db.zip");
        write_zip(&no_db, &[(MANIFEST, &manifest(FORMAT))]);
        assert_refused(&no_db, "INVALID_BACKUP");

        let newer = dir.path().join("newer.zip");
        write_zip(&newer, &[(MANIFEST, &manifest(FORMAT + 1)), (DB_ENTRY, b"")]);
        assert_refused(&newer, "INVALID_BACKUP");
    }

    #[test]
    fn refuses_paths_that_climb_out_of_the_books_folder() {
        let dir = TempDir::new();
        for name in ["books/../../evil.pdf", "../evil.db", "books/sub/x.pdf", "other/x.pdf"] {
            let path = dir.path().join("evil.zip");
            write_zip(&path, &[(MANIFEST, &manifest(FORMAT)), (DB_ENTRY, b""), (name, b"%PDF")]);
            assert_refused(&path, "INVALID_BACKUP");
        }
    }

    #[test]
    fn refuses_a_damaged_database_and_one_from_a_newer_foliora() {
        let dir = TempDir::new();
        let garbage = dir.path().join("garbage.zip");
        write_zip(&garbage, &[(MANIFEST, &manifest(FORMAT)), (DB_ENTRY, b"not a database at all, just text")]);
        assert_refused(&garbage, "INVALID_BACKUP");

        let newer_db = dir.path().join("newer.db");
        let conn = Connection::open(&newer_db).unwrap();
        conn.execute_batch(&format!("PRAGMA user_version = {}", db::SCHEMA_VERSION + 1)).unwrap();
        drop(conn);
        let newer = dir.path().join("newer-db.zip");
        write_zip(&newer, &[(MANIFEST, &manifest(FORMAT)), (DB_ENTRY, &fs::read(&newer_db).unwrap())]);
        assert_refused(&newer, "DB_TOO_NEW");
    }

    #[test]
    fn restoring_an_older_backup_migrates_it() {
        let dir = TempDir::new();
        // A library at schema 1: shelves exist, but no decoration catalog yet.
        let old_db = dir.path().join("old.db");
        let conn = Connection::open(&old_db).unwrap();
        conn.execute_batch(include_str!("../migrations/0001_init.sql")).unwrap();
        conn.execute_batch("PRAGMA user_version = 1").unwrap();
        drop(conn);
        let archive = dir.path().join("old.zip");
        write_zip(&archive, &[(MANIFEST, &manifest(FORMAT)), (DB_ENTRY, &fs::read(&old_db).unwrap())]);

        let mut lib = library(TempDir::new());
        restore(&mut lib.conn, &lib.paths, &archive).unwrap();
        assert_eq!(db::schema_version(&lib.conn).unwrap(), db::SCHEMA_VERSION);
        assert_eq!(decorations::list_catalog(&lib.conn).unwrap().len(), 6);
    }
}

//! Application preferences, stored as key/value rows in `app_settings`.

use std::collections::HashMap;

use rusqlite::{Connection, params};
use serde::Serialize;

use crate::error::{AppError, AppResult};

/// Each setting: its key, the values it may take, and its default.
const SETTINGS: &[(&str, &[&str], &str)] = &[
    ("theme", &["light", "dark", "system"], "light"),
    ("default_book_size", &["A5", "B5"], "B5"),
    ("default_orientation", &["VERTICAL", "HORIZONTAL"], "VERTICAL"),
    ("default_storage_mode", &["COPY", "LINK"], "COPY"),
];

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub theme: String,
    pub default_book_size: String,
    pub default_orientation: String,
    pub default_storage_mode: String,
}

/// All settings. A missing or unrecognised stored value reads as the default.
pub fn get(conn: &Connection) -> AppResult<Settings> {
    let mut stmt = conn.prepare("SELECT setting_key, setting_value FROM app_settings")?;
    let stored: HashMap<String, String> = stmt
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<Result<_, _>>()?;

    let value = |key: &str| -> String {
        let (_, allowed, default) = SETTINGS.iter().find(|(k, ..)| *k == key).expect("known setting");
        match stored.get(key) {
            Some(v) if allowed.contains(&v.as_str()) => v.clone(),
            _ => (*default).to_owned(),
        }
    };
    Ok(Settings {
        theme: value("theme"),
        default_book_size: value("default_book_size"),
        default_orientation: value("default_orientation"),
        default_storage_mode: value("default_storage_mode"),
    })
}

/// Stores one setting and returns them all.
pub fn set(conn: &Connection, key: &str, value: &str) -> AppResult<Settings> {
    let (_, allowed, _) = SETTINGS
        .iter()
        .find(|(k, ..)| *k == key)
        .ok_or_else(|| AppError::Validation(format!("Unknown setting: {key}")))?;
    if !allowed.contains(&value) {
        return Err(AppError::Validation(format!("{value} is not a valid value for {key}")));
    }
    conn.execute(
        "INSERT INTO app_settings (setting_key, setting_value) VALUES (?1, ?2)
         ON CONFLICT (setting_key) DO UPDATE SET setting_value = excluded.setting_value",
        params![key, value],
    )?;
    get(conn)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::open_in_memory;

    #[test]
    fn defaults_when_nothing_is_stored() {
        let conn = open_in_memory().unwrap();
        assert_eq!(
            get(&conn).unwrap(),
            Settings {
                theme: "light".into(),
                default_book_size: "B5".into(),
                default_orientation: "VERTICAL".into(),
                default_storage_mode: "COPY".into(),
            }
        );
    }

    #[test]
    fn stores_and_overwrites_a_setting() {
        let conn = open_in_memory().unwrap();
        assert_eq!(set(&conn, "theme", "dark").unwrap().theme, "dark");
        assert_eq!(set(&conn, "theme", "system").unwrap().theme, "system");
        let all = set(&conn, "default_storage_mode", "LINK").unwrap();
        assert_eq!((all.theme.as_str(), all.default_storage_mode.as_str()), ("system", "LINK"));
    }

    #[test]
    fn rejects_unknown_keys_and_values() {
        let conn = open_in_memory().unwrap();
        assert_eq!(set(&conn, "colour", "red").unwrap_err().code(), "VALIDATION");
        assert_eq!(set(&conn, "theme", "neon").unwrap_err().code(), "VALIDATION");
        assert_eq!(set(&conn, "default_book_size", "b5").unwrap_err().code(), "VALIDATION");
        assert_eq!(get(&conn).unwrap().theme, "light");
    }

    #[test]
    fn a_bad_stored_value_reads_as_the_default() {
        let conn = open_in_memory().unwrap();
        conn.execute("INSERT INTO app_settings VALUES ('theme', 'neon')", []).unwrap();
        assert_eq!(get(&conn).unwrap().theme, "light");
    }
}

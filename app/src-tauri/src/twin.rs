//! One library on two PCs. Each PC writes one file of its own in a folder the owner has on both, and only reads the files of the others.
use std::path::{Path, PathBuf};

/// The files stand in a folder of their own, so nothing else that is there is ever read or touched.
const OURS: &str = "Requeue library";
/// A page larger than this is not a page.
const PAGE: u64 = 50 << 20;

fn is_id(s: &str) -> bool {
    (8..=16).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
}

/// The folder has to be there. A drive that is not connected is not an empty folder.
fn place(dir: &str) -> Result<PathBuf, String> {
    let d = Path::new(dir);
    if !d.is_absolute() || !d.is_dir() {
        return Err("The folder cannot be reached right now".into());
    }
    Ok(if d.file_name().is_some_and(|n| n == OURS) { d.to_owned() } else { d.join(OURS) })
}

/// Every page in the folder. A copy that OneDrive or Dropbox made of one has another name and is left alone.
fn pages(dir: &str) -> Result<Vec<String>, String> {
    let at = place(dir)?;
    if !at.is_dir() {
        return Ok(vec![]);
    }
    let all = std::fs::read_dir(&at).map_err(|_| "The folder cannot be read")?;
    let own = |p: &Path| p.extension().is_some_and(|e| e == "json") && p.file_stem().and_then(|s| s.to_str()).is_some_and(is_id);
    Ok(all.flatten().map(|e| e.path()).filter(|p| own(p) && p.metadata().is_ok_and(|m| m.is_file() && m.len() <= PAGE)).take(20).filter_map(|p| std::fs::read_to_string(p).ok()).collect())
}

fn put(dir: &str, id: &str, text: &str) -> Result<(), String> {
    if !is_id(id) {
        return Err("This is not a name for a PC".into());
    }
    serde_json::from_str::<serde::de::IgnoredAny>(text).map_err(|e| e.to_string())?;
    let at = place(dir)?;
    let wrong = |e: std::io::Error| format!("Requeue cannot write in this folder: {e}");
    std::fs::create_dir_all(&at).map_err(wrong)?;
    // the other PC never sees half a page
    let new = at.join(format!("{id}.part"));
    std::fs::write(&new, text).map_err(wrong)?;
    std::fs::rename(&new, at.join(format!("{id}.json"))).map_err(|e| {
        let _ = std::fs::remove_file(&new);
        wrong(e)
    })
}

/// What the owner calls this PC in Windows.
pub fn pc_name() -> String {
    let n = if cfg!(windows) { std::env::var("COMPUTERNAME").ok() } else { std::fs::read_to_string("/etc/hostname").ok() };
    n.map(|n| n.trim().chars().take(40).collect::<String>()).filter(|n| !n.is_empty()).unwrap_or_else(|| "This PC".into())
}

#[tauri::command(async)]
pub fn twin_read(dir: String) -> Result<Vec<String>, String> {
    pages(&dir)
}

#[tauri::command(async)]
pub fn twin_write(dir: String, id: String, text: String) -> Result<(), String> {
    put(&dir, &id, &text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_pc_has_its_own_page() {
        let d = std::env::temp_dir().join(format!("loadout-twin-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        let dir = d.to_str().unwrap();
        assert!(pages(dir).is_err(), "a folder that is gone is not an empty one");
        assert!(put(dir, "aaaaaaaa11", "{}").is_err() && !d.exists(), "and it is not made again on a drive that is away");
        std::fs::create_dir_all(&d).unwrap();
        assert_eq!(pages(dir).unwrap().len(), 0);
        put(dir, "aaaaaaaa11", r#"{"n":1}"#).unwrap();
        put(dir, "bbbbbbbb22", r#"{"n":2}"#).unwrap();
        put(dir, "aaaaaaaa11", r#"{"n":3}"#).unwrap();
        // what a cloud drive makes of two changes at once, a page on its way, and somebody else's file
        for n in ["aaaaaaaa11-LAPTOP.json", "aaaaaaaa11 (1).json", "cccccccc33.part", "notes.json"] {
            std::fs::write(d.join(OURS).join(n), "x").unwrap();
        }
        let mut l = pages(dir).unwrap();
        l.sort();
        assert_eq!(l, [r#"{"n":2}"#, r#"{"n":3}"#]);
        assert_eq!(pages(d.join(OURS).to_str().unwrap()).unwrap().len(), 2, "the inner folder itself can be chosen");
        for id in ["../../evil1", "short", "UPPERCASE1", "a.b.c.d.e.f"] {
            assert!(put(dir, id, "{}").is_err());
        }
        assert!(put(dir, "aaaaaaaa11", "{half").is_err());
        std::fs::remove_dir_all(&d).unwrap();
    }
}

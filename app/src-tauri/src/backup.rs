//! Copies of the owner's saves, in plain folders that open without Requeue: `<folder>/<game>/<day and time>/`.
//! A save place is written down as `<winDocuments>/My Games/X`, not as a full path, so a copy also fits another PC,
//! and nothing outside the usual save places is ever written. A save is never deleted, only copied over.

use crate::book::Places;
use crate::found::list;
use serde::{Deserialize, Serialize};
use std::path::{Component, Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const CARD: &str = "loadout.json";
/// How many copies of one game stay. The oldest leaves when a new one comes.
const STAY: usize = 5;
pub const MOST: u64 = 2 << 30;
/// A copy that nobody asked for stays smaller.
pub const AUTO: u64 = 300 << 20;
const MANY: usize = 20_000;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Kept {
    /// The folder's name, which is also its day and time.
    pub folder: String,
    pub when: u64,
    pub files: u32,
    pub bytes: u64,
}

#[derive(Serialize, Deserialize)]
struct Card {
    game: String,
    kept: Kept,
    /// Changes when any file does.
    mark: String,
    roots: Vec<Root>,
}

#[derive(Serialize, Deserialize)]
struct Root {
    /// The place, such as `<winAppData>/EldenRing`.
    at: String,
    /// Its folder inside the copy.
    under: String,
    file: bool,
}

fn say(e: std::io::Error) -> String {
    e.to_string()
}

/// A name that Windows takes for a folder.
fn safe(name: &str) -> String {
    let s: String = name.chars().map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { ' ' } else { c }).take(80).collect();
    let s = s.split_whitespace().collect::<Vec<_>>().join(" ").trim_end_matches('.').trim().to_string();
    let first = s.split('.').next().unwrap_or("").to_ascii_uppercase();
    let taken = ["CON", "PRN", "AUX", "NUL"].contains(&first.as_str()) || (first.len() == 4 && (first.starts_with("COM") || first.starts_with("LPT")));
    if s.is_empty() || taken { format!("Game {s}").trim().into() } else { s }
}

/// Every plain file under a place, with its path from there. Links are not followed.
fn files(root: &Path) -> Result<Vec<(PathBuf, PathBuf, u64, SystemTime)>, String> {
    let (mut out, mut todo) = (vec![], vec![(root.to_path_buf(), PathBuf::new())]);
    while let Some((p, rel)) = todo.pop() {
        let Ok(m) = p.symlink_metadata() else { continue };
        if m.is_dir() {
            todo.extend(list(&p).into_iter().filter_map(|c| Some((c.clone(), rel.join(c.file_name()?)))));
        } else if m.is_file() {
            out.push((p, rel, m.len(), m.modified().unwrap_or(UNIX_EPOCH)));
        }
        if out.len() > MANY {
            return Err("There are too many save files to copy".into());
        }
    }
    out.sort_by(|a, b| a.1.cmp(&b.1));
    Ok(out)
}

fn copy(from: &Path, to: &Path, at: SystemTime) -> Result<(), String> {
    if let Some(d) = to.parent() {
        std::fs::create_dir_all(d).map_err(say)?;
    }
    std::fs::copy(from, to).map_err(say)?;
    if let Ok(f) = std::fs::OpenOptions::new().write(true).open(to) {
        let _ = f.set_modified(at);
    }
    Ok(())
}

fn card(dir: &Path) -> Option<Card> {
    serde_json::from_str(&std::fs::read_to_string(dir.join(CARD)).ok()?).ok()
}

fn all(to: &Path, name: &str) -> Vec<(PathBuf, Card)> {
    let mut a: Vec<_> = list(&to.join(safe(name))).into_iter().filter_map(|d| Some((d.clone(), card(&d)?))).collect();
    a.sort_by(|x, y| y.1.kept.when.cmp(&x.1.kept.when).then(y.1.kept.folder.cmp(&x.1.kept.folder)));
    a
}

/// The copies of one game, the newest first.
pub fn kept(to: &Path, name: &str) -> Vec<Kept> {
    all(to, name).into_iter().map(|(d, c)| Kept { folder: d.file_name().unwrap_or_default().to_string_lossy().into(), ..c.kept }).collect()
}

/// What to do with a copy: its day and time, the largest it may be, and an older copy that must stay.
pub struct How<'a> {
    pub label: &'a str,
    pub most: u64,
    pub spare: &'a str,
}

/// Copies the saves of one game. `None` when a copy of the same files is there already.
pub fn make(places: &Places, base: Option<&Path>, roots: &[PathBuf], name: &str, to: &Path, how: &How) -> Result<Option<Kept>, String> {
    let mut plan = vec![];
    let (mut bytes, mut n, mut mark) = (0, 0, 0xcbf2_9ce4_8422_2325u64);
    let mut mix = |s: &str| s.bytes().for_each(|b| mark = (mark ^ b as u64).wrapping_mul(0x100_0000_01b3));
    for (i, r) in roots.iter().enumerate() {
        // a place inside another one is copied with it, and the copies themselves are not a save
        if roots.iter().enumerate().any(|(j, o)| r.starts_with(o) && (r != o || j < i)) || to.starts_with(r) {
            continue;
        }
        let Some(at) = places.short(r, base) else { continue };
        let f = files(r)?;
        for (_, rel, len, t) in &f {
            bytes += len;
            n += 1;
            mix(&format!("{at}|{}|{len}|{}", rel.display(), t.duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())));
        }
        if !f.is_empty() {
            let last = safe(&r.file_name().unwrap_or_default().to_string_lossy());
            plan.push((Root { at, under: format!("{} {last}", plan.len() + 1), file: r.is_file() }, f));
        }
    }
    if n == 0 {
        return Err("No saves were found for this game".into());
    }
    if bytes > how.most {
        return Err(format!("The saves are larger than {} MB, so they were not copied", how.most >> 20));
    }
    let (mark, old) = (format!("{mark:x}"), all(to, name));
    if old.iter().any(|c| c.1.mark == mark) {
        return Ok(None);
    }
    let label: String = how.label.chars().filter(|c| c.is_ascii_digit() || " .-".contains(*c)).take(24).collect();
    let label = if label.trim_matches([' ', '.']).is_empty() { "copy" } else { label.trim_matches([' ', '.']) };
    let home = to.join(safe(name));
    let dir = (1..100).map(|i| home.join(if i == 1 { label.to_string() } else { format!("{label} {i}") })).find(|d| !d.exists()).ok_or("There are too many copies from this minute")?;
    let kept = Kept { folder: dir.file_name().unwrap_or_default().to_string_lossy().into(), when: SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs()), files: n, bytes };
    let copied = (|| {
        std::fs::create_dir_all(&dir).map_err(say)?;
        for (r, f) in &plan {
            for (from, rel, _, t) in f {
                let to = if r.file { dir.join(&r.under) } else { dir.join(&r.under).join(rel) };
                copy(from, &to, *t)?;
            }
        }
        // the card comes last: a folder without one is not a whole copy
        let c = Card { game: name.into(), kept: kept.clone(), mark, roots: plan.into_iter().map(|p| p.0).collect() };
        std::fs::write(dir.join(CARD), serde_json::to_string_pretty(&c).unwrap_or_default()).map_err(say)
    })();
    if let Err(e) = copied {
        let _ = std::fs::remove_dir_all(&dir);
        return Err(e);
    }
    let is_spare = |d: &Path| !how.spare.is_empty() && d.file_name().is_some_and(|n| n == how.spare);
    for (d, _) in old.into_iter().skip(STAY - 1).filter(|(d, _)| !is_spare(d)) {
        let _ = std::fs::remove_dir_all(d);
    }
    Ok(Some(kept))
}

/// Puts a copy back over the saves of today. Files that the copy does not have stay as they are.
pub fn restore(places: &Places, base: Option<&Path>, name: &str, to: &Path, folder: &str) -> Result<u32, String> {
    if Path::new(folder).components().count() != 1 || !matches!(Path::new(folder).components().next(), Some(Component::Normal(_))) {
        return Err("This is not a copy".into());
    }
    let dir = to.join(safe(name)).join(folder);
    let c = card(&dir).ok_or("This copy is not complete")?;
    let mut plan = vec![];
    for r in &c.roots {
        let at = places.long(&r.at, base).ok_or_else(|| if r.at.starts_with("<base>") { "Install the game first: it keeps its saves in its own folder".to_string() } else { "This copy points to a place that is not for saves".to_string() })?;
        let under = Path::new(&r.under);
        if under.components().count() != 1 || !matches!(under.components().next(), Some(Component::Normal(_))) {
            return Err("This is not a copy".into());
        }
        for (from, rel, _, t) in files(&dir.join(under))? {
            plan.push((from, if r.file { at.clone() } else { at.join(rel) }, t));
        }
    }
    if plan.iter().any(|(_, to, _)| crate::packaged::hidden(to)) {
        return Err(format!("Windows does not let a Microsoft Store app put new files where this game keeps its saves. Nothing was changed. Start the game once so that it makes its files, or copy them yourself from {}", dir.display()));
    }
    let n = plan.len() as u32;
    for (from, to, t) in plan {
        copy(&from, &to, t)?;
    }
    Ok(n)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    fn read(p: PathBuf) -> String {
        std::fs::read_to_string(p).unwrap()
    }

    #[test]
    fn a_save_goes_out_and_comes_back() {
        let t = Tmp::new("backup");
        let (home, to, game) = (t.0.join("home"), t.0.join("copies"), t.0.join("games/One"));
        let places = Places::of(vec![("<home>", home.clone())]);
        t.put("home/Saved/One/slot1.sav", "first");
        t.put("home/Saved/One/deep/world.dat", "w");
        t.put("games/One/settings.ini", "a=1");
        let roots = [home.join("Saved/One"), home.join("Saved/One/deep"), game.join("settings.ini")];
        let make = |l: &str| make(&places, Some(&game), &roots, "One: The Game?", &to, &How { label: l, most: MOST, spare: "" });
        let a = make("2026-12-26 04.30").unwrap().unwrap();
        assert_eq!((a.files, a.folder.as_str()), (3, "2026-12-26 04.30"));
        assert!(to.join("One The Game/2026-12-26 04.30/1 One/deep/world.dat").is_file());
        assert_eq!(make("2026-12-26 04.31").unwrap(), None, "nothing changed");
        t.put("home/Saved/One/slot1.sav", "second one");
        t.put("home/Saved/One/slot2.sav", "new");
        t.put("games/One/settings.ini", "a=22");
        assert!(make("2026-12-26 04.30").unwrap().unwrap().folder.ends_with(" 2"));
        assert_eq!(kept(&to, "One: The Game?").len(), 2);
        // another PC: nothing is there yet
        std::fs::remove_dir_all(home.join("Saved/One/deep")).unwrap();
        assert_eq!(restore(&places, Some(&game), "One: The Game?", &to, &a.folder).unwrap(), 3);
        assert_eq!(read(home.join("Saved/One/slot1.sav")), "first");
        assert_eq!(read(home.join("Saved/One/deep/world.dat")), "w");
        assert_eq!(read(game.join("settings.ini")), "a=1");
        assert_eq!(read(home.join("Saved/One/slot2.sav")), "new", "what the copy does not know stays");
        assert!(restore(&places, None, "One: The Game?", &to, &a.folder).unwrap_err().starts_with("Install"));
        for i in 0..7 {
            t.put("home/Saved/One/slot1.sav", &"x".repeat(i + 20));
            make(&format!("2026-12-27 0{i}.00")).unwrap().unwrap();
        }
        assert_eq!(kept(&to, "One: The Game?").len(), STAY);
        assert_eq!(kept(&to, "One: The Game?")[0].folder, "2026-12-27 06.00");
        // the oldest is about to come back, so it stays, and a large save is left alone
        t.put("home/Saved/One/slot1.sav", "z");
        let how = |most| How { label: "2026-12-28 01.00", most, spare: "2026-12-27 02.00" };
        assert!(super::make(&places, Some(&game), &roots, "One: The Game?", &to, &how(2)).is_err());
        super::make(&places, Some(&game), &roots, "One: The Game?", &to, &how(MOST)).unwrap().unwrap();
        assert!(kept(&to, "One: The Game?").iter().any(|k| k.folder == "2026-12-27 02.00"));
    }

    #[test]
    fn a_strange_copy_writes_nothing() {
        let t = Tmp::new("backup2");
        let places = Places::of(vec![("<home>", t.0.join("home")), ("<winDir>", t.0.join("win"))]);
        for (i, at) in ["<home>/../out", "/etc/x", "<winDir>/System32", "<home>", "<winAppData>/x", "<home>/AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Startup", "C:\\x"].iter().enumerate() {
            t.put(&format!("c/G/{i}/1 a/f.txt"), "x");
            let card = Card { game: "G".into(), kept: Kept { folder: String::new(), when: 1, files: 1, bytes: 1 }, mark: String::new(), roots: vec![Root { at: at.to_string(), under: "1 a".into(), file: false }] };
            t.put(&format!("c/G/{i}/{CARD}"), &serde_json::to_string(&card).unwrap());
            assert!(restore(&places, None, "G", &t.0.join("c"), &i.to_string()).is_err(), "{at}");
        }
        assert!(restore(&places, None, "G", &t.0.join("c"), "../G/0").is_err());
        assert!(!t.0.join("home").exists() && !t.0.join("out").exists() && !t.0.join("win").exists());
    }

    #[test]
    fn folder_names_fit_windows() {
        assert_eq!(safe("What Remains of Edith Finch..."), "What Remains of Edith Finch");
        assert_eq!(safe("a/b\\c:d"), "a b c d");
        assert_eq!(safe("con"), "Game con");
        assert_eq!(safe("..."), "Game");
    }
}

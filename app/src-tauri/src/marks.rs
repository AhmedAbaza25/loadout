//! Achievements of a local game, by Steam's own names for them: from the file that some copies write beside their saves, and
//! from the save itself when the game keeps its achievements there. Everything is only read.

use crate::book::Places;
use crate::found::list;
use serde_json::Value;
use std::collections::{BTreeSet, HashMap};
use std::path::{Path, PathBuf};

const NAMES: [&str; 7] = ["achievements.json", "achievements.ini", "achiev.ini", "achieve.ini", "user_stats.ini", "stats.ini", "achievements.txt"];
const MOST: u64 = 8 << 20;

/// By name, with when each was unlocked. 0 when the file does not say.
pub type Got = HashMap<String, u64>;

fn find(d: &Path, deep: u8, left: &mut u32, out: &mut Vec<PathBuf>) {
    for c in list(d) {
        let n = c.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
        if c.is_dir() {
            if deep > 0 && *left > 0 && !c.is_symlink() {
                *left -= 1;
                find(&c, deep - 1, left, out);
            }
        } else if NAMES.contains(&n.as_str()) {
            out.push(c);
        }
    }
}

/// The folders that carry the game's Steam number, in the places where such copies keep their progress.
fn numbered(places: &Places, id: &str) -> Vec<PathBuf> {
    let mut tops = Vec::new();
    for d in ["<winAppData>", "<winLocalAppData>", "<xdgData>"].iter().filter_map(|k| places.get(k)) {
        tops.extend(list(d).into_iter().filter(|c| {
            let n = c.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
            ["steam", "emu", "gse", "saves", "empress", "tenoke", "onlinefix"].iter().any(|x| n.contains(x))
        }));
    }
    if let Some(p) = places.get("<winPublic>") {
        tops.extend(list(p));
        tops.extend(list(&p.join("Documents")));
    }
    if let Some(p) = places.get("<winProgramData>") {
        tops.push(p.join("Steam"));
    }
    let mut out = Vec::new();
    for t in tops {
        out.push(t.join(id));
        out.extend(list(&t).into_iter().map(|c| c.join(id)));
    }
    out.retain(|p| p.is_dir());
    out
}

/// Every achievements file that belongs to this game.
fn spots(places: &Places, steam: u32, dir: &str) -> Vec<PathBuf> {
    let mut at = Vec::new();
    for d in numbered(places, &steam.to_string()) {
        find(&d, 3, &mut 100, &mut at);
    }
    if !dir.is_empty() {
        let p = Path::new(dir);
        find(if p.is_file() { p.parent().unwrap_or(p) } else { p }, 3, &mut 400, &mut at);
    }
    at
}

/// When the newest of the game's achievements files and saves was written, in Unix milliseconds. It only looks at dates, so it can
/// be asked again and again while a game runs.
pub fn stamp(places: &Places, steam: u32, dir: &str, save: &Path) -> u64 {
    let mut l: Vec<_> = if steam > 0 { spots(places, steam, dir).iter().filter_map(|p| p.metadata().ok()?.modified().ok()).collect() } else { vec![] };
    if save.is_absolute() {
        l.extend(inside(save).into_iter().filter_map(|x| x.0));
    }
    l.into_iter().filter_map(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).max().unwrap_or(0)
}

pub fn files(places: &Places, steam: u32, dir: &str) -> Got {
    let mut got = Got::new();
    for p in spots(places, steam, dir).into_iter().filter(|p| p.metadata().is_ok_and(|m| m.len() < MOST)) {
        let Ok(b) = std::fs::read(&p) else { continue };
        let t = String::from_utf8_lossy(&b);
        let t = t.trim_start_matches('\u{feff}').trim_start();
        let l = serde_json::from_str(t).map(|v| json(&v)).unwrap_or_else(|_| ini(t));
        for (k, when) in l {
            let o = got.entry(k).or_insert(when);
            if *o == 0 || when > 0 && when < *o {
                *o = when;
            }
        }
    }
    got
}

fn json(v: &Value) -> Vec<(String, u64)> {
    let on = |a: &Value| ["earned", "achieved", "unlocked", "Achieved"].iter().any(|k| yes(&a[*k]));
    let when = |a: &Value| ["earned_time", "unlock_time", "UnlockTime", "time"].iter().find_map(|k| a[*k].as_u64()).unwrap_or(0);
    match v {
        Value::Object(o) => o.iter().filter(|(_, a)| on(a)).map(|(k, a)| (k.clone(), when(a))).collect(),
        Value::Array(l) => l.iter().filter(|a| on(a)).filter_map(|a| Some((["name", "id", "apiname"].iter().find_map(|k| a[*k].as_str())?.to_string(), when(a)))).collect(),
        _ => vec![],
    }
}

fn yes(v: &Value) -> bool {
    v == &Value::Bool(true) || v.as_i64() == Some(1) || v.as_str().is_some_and(|s| s == "1" || s.eq_ignore_ascii_case("true"))
}

/// `[NAME]` with `Achieved=1` under it, or `"NAME" = {unlocked = true, time = 1700000000}`.
fn ini(t: &str) -> Vec<(String, u64)> {
    let mut out: Vec<(String, u64)> = Vec::new();
    let (mut part, mut on, mut when) = (String::new(), false, 0);
    let mut lines: Vec<&str> = t.lines().map(str::trim).collect();
    lines.push("[");
    for l in lines {
        if let Some(n) = l.strip_prefix('[') {
            if on && !part.is_empty() {
                out.push((std::mem::take(&mut part), when));
            }
            part = n.trim_end_matches(']').trim().to_string();
            (on, when) = (false, 0);
            continue;
        }
        let Some((k, v)) = l.split_once('=') else { continue };
        let (k, v) = (k.trim().trim_matches('"'), v.trim());
        if let Some(inside) = v.strip_prefix('{') {
            let f: HashMap<String, String> = inside.trim_end_matches('}').split(',').filter_map(|x| x.split_once('=')).map(|(a, b)| (a.trim().to_lowercase(), b.trim().trim_matches('"').to_string())).collect();
            if f.get("unlocked").or_else(|| f.get("achieved")).is_some_and(|x| x == "true" || x == "1") {
                out.push((k.into(), f.get("time").and_then(|t| t.parse().ok()).unwrap_or(0)));
            }
            continue;
        }
        let v = v.trim_matches('"');
        match k.to_lowercase().as_str() {
            "achieved" | "haveachieved" | "unlocked" => on = v == "1" || v.eq_ignore_ascii_case("true"),
            // one byte written as text, followed by three more
            "state" => on = v.starts_with("01"),
            "unlocktime" | "timestamp" | "haveachievedtime" | "time" => when = moment(v),
            _ => {}
        }
    }
    out
}

/// Unix seconds, written as a number or as its bytes in order.
fn moment(v: &str) -> u64 {
    let now = 1_000_000_000..5_000_000_000u64;
    if let Some(t) = v.parse().ok().filter(|t| now.contains(t)) {
        return t;
    }
    let b: Option<Vec<u8>> = v.get(..8).map(|h| (0..4).filter_map(|i| u8::from_str_radix(h.get(i * 2..i * 2 + 2)?, 16).ok()).collect());
    b.filter(|b| b.len() == 4).map(|b| u32::from_le_bytes(b.try_into().unwrap()) as u64).filter(|t| now.contains(t)).unwrap_or(0)
}

/// Whether a name says that what is under it are achievements.
fn about(k: &str) -> bool {
    let k = k.to_lowercase();
    k.contains("achiev") || k.contains("troph")
}

/// The files of a save, with when each was written.
fn inside(dir: &Path) -> Vec<(Option<std::time::SystemTime>, PathBuf)> {
    let mut l = Vec::new();
    let mut todo = vec![(dir.to_path_buf(), 0)];
    while let Some((p, deep)) = todo.pop() {
        for c in list(&p) {
            if c.is_dir() {
                let n = c.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
                if deep < 4 && l.len() < 2000 && !n.contains("backup") && !n.contains("cache") {
                    todo.push((c, deep + 1));
                }
            } else if let Ok(m) = c.metadata() {
                if (8..MOST).contains(&m.len()) {
                    l.push((m.modified().ok(), c));
                }
            }
        }
    }
    l
}

/// The achievements that a save names as unlocked. `ids` are Steam's names for them.
pub fn saved(dir: &Path, ids: &[String]) -> Vec<String> {
    let all: HashMap<String, &String> = ids.iter().filter(|i| i.len() > 2).map(|i| (i.to_lowercase(), i)).collect();
    let mut l = inside(dir);
    l.sort_by(|a, b| b.0.cmp(&a.0));
    let (mut sure, mut said) = (BTreeSet::new(), BTreeSet::new());
    for (_, p) in l.into_iter().take(40) {
        let Ok(b) = std::fs::read(&p) else { continue };
        if b.starts_with(b"GVAS") {
            unreal(&b, &all, &mut sure, &mut said);
            continue;
        }
        let b = crate::hours::plain(b);
        let Ok(t) = std::str::from_utf8(&b) else { continue };
        if let Ok(v) = serde_json::from_str::<Value>(t.trim_start_matches('\u{feff}').trim_start()) {
            walk(&v, about(&p.file_name().unwrap_or_default().to_string_lossy()), 0, &all, &mut sure, &mut said);
        }
    }
    // a list that names every achievement is more likely the game's own list than what was unlocked
    if said.len() < all.len() {
        sure.extend(said);
    }
    sure.into_iter().collect()
}

/// `sure` are marked as unlocked one by one. `said` are only named in a list of achievements.
fn walk(v: &Value, near: bool, deep: u8, all: &HashMap<String, &String>, sure: &mut BTreeSet<String>, said: &mut BTreeSet<String>) {
    let id = |s: &str| all.get(&s.to_lowercase()).map(|x| x.to_string());
    let on = |a: &Value| ["unlocked", "isUnlocked", "IsUnlocked", "Unlocked", "earned", "Earned", "achieved", "Achieved", "completed", "Completed", "done", "obtained"].iter().any(|k| yes(&a[*k]));
    match v {
        Value::Object(o) if deep < 9 => {
            if near && on(v) {
                sure.extend(["id", "Id", "ID", "name", "Name", "key", "Key", "apiName", "steamId"].iter().find_map(|k| id(v[*k].as_str()?)));
            }
            for (k, x) in o {
                if let Some(i) = id(k).filter(|_| near && (x == &Value::Bool(true) || on(x))) {
                    sure.insert(i);
                }
                walk(x, near || about(k), deep + 1, all, sure, said);
            }
        }
        Value::Array(l) if deep < 9 => l.iter().take(2000).for_each(|x| match x.as_str().and_then(id).filter(|_| near) {
            Some(i) => { said.insert(i); }
            None => walk(x, near, deep + 1, all, sure, said),
        }),
        // some games keep one JSON inside another as text
        Value::String(s) if deep < 9 && s.len() > 20 && s.starts_with(['{', '[']) => {
            if let Ok(x) = serde_json::from_str::<Value>(s) {
                walk(&x, near, deep + 3, all, sure, said);
            }
        }
        _ => {}
    }
}

/// Unreal writes a property's name, its type and how long it is. Inside one that is about achievements, a name followed by a
/// yes or no is an entry of a map, and a name alone is an entry of a list.
fn unreal(b: &[u8], all: &HashMap<String, &String>, sure: &mut BTreeSet<String>, said: &mut BTreeSet<String>) {
    let word = |at: usize| -> Option<(&str, usize)> {
        let n = u32::from_le_bytes(b.get(at..at + 4)?.try_into().ok()?) as usize;
        let s = b.get(at + 4..(at + 4).checked_add(n.checked_sub(1).filter(|n| (1..200).contains(n))?)?)?;
        (b.get(at + 3 + n) == Some(&0) && s.iter().all(|c| (32..127).contains(c))).then(|| (std::str::from_utf8(s).unwrap_or(""), at + 4 + n))
    };
    let mut i = 4;
    while i + 12 < b.len() {
        let Some((name, at)) = word(i) else { i += 1; continue };
        i = at;
        if !about(name) {
            continue;
        }
        let Some((kind, at)) = word(at).filter(|k| k.0 == "ArrayProperty" || k.0 == "MapProperty" || k.0 == "SetProperty") else { continue };
        let long = b.get(at..at + 4).map_or(0, |x| u32::from_le_bytes(x.try_into().unwrap()) as usize);
        let end = (at + 8 + long + 120).min(b.len());
        let yes_no = kind == "MapProperty" && b[at..end].windows(12).take(80).any(|w| w == b"BoolProperty");
        let mut j = at + 8;
        while j + 5 < end {
            let Some((w, next)) = word(j) else { j += 1; continue };
            j = next;
            if let Some(id) = all.get(&w.to_lowercase()) {
                if !yes_no {
                    said.insert(id.to_string());
                } else if b.get(next) == Some(&1) {
                    sure.insert(id.to_string());
                }
            }
        }
        i = j.max(i);
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_new_unlock_changes_the_stamp() {
        let (d, s) = (Tmp::new("stamp"), Tmp::new("stamp-save"));
        let p = Places::of(vec![]);
        let f = d.put("bin/achievements.json", r#"{"A": {"earned": true, "earned_time": 1700000000}}"#);
        let old = std::time::SystemTime::now() - std::time::Duration::from_secs(900);
        std::fs::File::options().write(true).open(&f).unwrap().set_modified(old).unwrap();
        let at = |s: &Path| stamp(&p, 440, &d.0.to_string_lossy(), s);
        let was = at(Path::new(""));
        assert!(was > 0 && was == at(&s.0));
        d.put("bin/achievements.json", r#"{"A": {"earned": true}, "B": {"earned": true}}"#);
        assert!(at(Path::new("")) > was);
        assert_eq!(files(&p, 440, &d.0.to_string_lossy()).len(), 2);
    }

    use super::*;
    use crate::found::tests::Tmp;

    fn ids() -> Vec<String> {
        ["ACH_ONE", "ACH_TWO", "ACH_THREE"].map(String::from).to_vec()
    }

    #[test]
    fn reads_every_kind_of_file() {
        let got = ini("[SteamAchievements]\n00000=ACH_ONE\nCount=1\n[ACH_ONE]\nAchieved=1\nUnlockTime=1700000000\n[ACH_TWO]\nAchieved=0\nUnlockTime=0\n");
        assert_eq!(got, [("ACH_ONE".to_string(), 1_700_000_000)]);
        assert_eq!(ini("[A]\nState=0100000000\nTime=00F1536500\n[B]\nState=0000000000\n"), [("A".to_string(), 1_700_000_000)]);
        assert_eq!(ini("[ACHIEVEMENTS]\n\"A\" = {unlocked = true, time = 1700000000}\n\"B\" = {unlocked = false, time = 0}"), [("A".to_string(), 1_700_000_000)]);
        assert_eq!(json(&serde_json::json!({"A": {"earned": true, "earned_time": 5}, "B": {"earned": false}})), [("A".to_string(), 5)]);
    }

    #[test]
    fn finds_the_files() {
        let t = Tmp::new("marks");
        t.put("pub/Documents/Steam/X/620/achievements.ini", "[ACH_ONE]\nAchieved=1\n");
        t.put("roam/GSE Saves/620/achievements.json", r#"{"ACH_TWO":{"earned":true,"earned_time":1700000000}}"#);
        t.put("roam/Other/620/achievements.json", r#"{"ACH_THREE":{"earned":true}}"#);
        let p = Places::of(vec![("<winPublic>", t.0.join("pub")), ("<winAppData>", t.0.join("roam"))]);
        assert_eq!(files(&p, 620, ""), HashMap::from([("ACH_ONE".into(), 0), ("ACH_TWO".into(), 1_700_000_000)]));
        assert!(files(&p, 621, "").is_empty());
    }

    #[test]
    fn reads_them_from_the_save() {
        let t = Tmp::new("marksave");
        t.put("a/save.json", r#"{"name":"ACH_THREE","unlockedAchievements":["ach_one"],"trophies":{"ACH_TWO":true,"ACH_THREE":false}}"#);
        assert_eq!(saved(&t.0.join("a"), &ids()), ["ACH_ONE", "ACH_TWO"]);
        // the whole list proves nothing
        t.put("b/save.json", r#"{"achievements":["ACH_ONE","ACH_TWO","ACH_THREE"]}"#);
        assert!(saved(&t.0.join("b"), &ids()).is_empty());
        let w = |s: &str| [&(s.len() as u32 + 1).to_le_bytes()[..], s.as_bytes(), &[0]].concat();
        let list = [2u32.to_le_bytes().to_vec(), w("ACH_ONE"), w("ACH_THREE")].concat();
        let b = [b"GVAS".to_vec(), vec![0; 9], w("UnlockedAchievements"), w("ArrayProperty"), (list.len() as u64).to_le_bytes().to_vec(), w("StrProperty"), vec![0], list].concat();
        std::fs::create_dir_all(t.0.join("c")).unwrap();
        std::fs::write(t.0.join("c/s.sav"), b).unwrap();
        assert_eq!(saved(&t.0.join("c"), &ids()), ["ACH_ONE", "ACH_THREE"]);
        let map = [vec![0; 4], 2u32.to_le_bytes().to_vec(), w("ACH_ONE"), vec![1], w("ACH_TWO"), vec![0]].concat();
        let b = [b"GVAS".to_vec(), vec![0; 9], w("AchievementStates"), w("MapProperty"), (map.len() as u64).to_le_bytes().to_vec(), w("NameProperty"), w("BoolProperty"), vec![0], map].concat();
        std::fs::create_dir_all(t.0.join("d")).unwrap();
        std::fs::write(t.0.join("d/s.sav"), b).unwrap();
        assert_eq!(saved(&t.0.join("d"), &ids()), ["ACH_ONE"]);
    }
}

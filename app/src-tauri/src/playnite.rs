//! Moving in from Playnite: its games, their hours, sessions, achievements and what the owner wrote about them.
//! Playnite keeps a LiteDB 4 file for each kind of thing in `library`, and its add-ons keep a small file for each game in
//! `ExtensionsData`. All of it is only read. While Playnite is open it holds its files, so it has to be closed first.

use crate::found::list;
use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::path::{Path, PathBuf};

const PAGE: usize = 4096;
const BIG: u64 = 1 << 30;
const STORES: [(&str, &str); 14] = [
    ("cb91dfc9-b977-43bf-8e70-55f46e410fab", "steam"),
    ("00000002-dbd1-46c6-b5d0-b1ba559d10e4", "epic"),
    ("ead65c3b-2f8f-4e37-b4e6-b3de6be540c6", "epic"),
    ("aebe8b7c-6dc3-4a66-af31-e7375c6b5e9e", "gog"),
    ("03689811-3f33-4dfb-a121-2ee168fb9a5c", "gog"),
    ("7e4fbb5e-2ae3-48d4-8ba0-6b30e7a4e287", "xbox"),
    ("c2f038e5-8b92-4877-91f1-da9094155fc5", "ubisoft"),
    ("85dd7072-2f20-4e76-a007-41035e390724", "ea"),
    ("e3c26a3d-d695-4cb7-a769-5ff7612c7edd", "bnet"),
    ("88409022-088a-4de8-805a-fdbac291f00a", "rockstar"),
    ("317a5e2e-eac1-48bc-adb3-fb9e321afd3f", "riot"),
    ("00000001-ebb2-4eec-abcb-7c89937a42bb", "itch"),
    ("e4ac81cb-1b1a-4ec9-8639-9a9633989a71", "ps"),
    ("e4ac81cb-1b1a-4ec9-8639-9a9633989a72", "nin"),
];
const SESSIONS: &str = "afbb1a0d-04a1-4d0c-9afa-c6e42ca855b4/GameActivity";
const MARKS: &str = "cebe6d32-8c46-4459-b993-5a5189d60788/SuccessStory";

/// One game as Playnite knows it. Dates are Unix seconds, and 0 or empty means that nothing says.
#[derive(Debug, Default, Serialize)]
pub struct Game {
    name: String,
    /// `steam`, `gog` and so on, `ps` and `nin` for a console's own list, or empty for a game the owner added.
    store: &'static str,
    /// What the store calls it. For Steam this is the number of the game.
    id: String,
    /// `ps`, `nin`, `xbox`, `phone` or `other` when it is not a PC game.
    machine: &'static str,
    dir: String,
    /// The folder can be read right now.
    here: bool,
    size: u64,
    /// The program that starts it.
    exe: String,
    installed: bool,
    hidden: bool,
    minutes: u64,
    last: i64,
    status: String,
    /// Out of 100.
    score: u64,
    year: u32,
    notes: String,
    groups: Vec<String>,
    /// When a session started, and its minutes.
    sessions: Vec<(i64, u64)>,
    /// Steam's own name of the achievement, the name people read, and when it was unlocked (0 when unknown).
    marks: Vec<(String, String, i64)>,
    /// How many achievements the game has.
    of: usize,
}

#[derive(Debug, Serialize)]
pub struct Library {
    dir: String,
    games: Vec<Game>,
}

struct Bytes<'a>(&'a [u8]);

impl<'a> Bytes<'a> {
    fn take(&mut self, n: usize) -> Option<&'a [u8]> {
        let (a, b) = self.0.split_at_checked(n)?;
        self.0 = b;
        Some(a)
    }
    fn fixed<const N: usize>(&mut self) -> Option<[u8; N]> {
        self.take(N)?.try_into().ok()
    }
    fn int(&mut self) -> Option<i32> {
        Some(i32::from_le_bytes(self.fixed()?))
    }
    fn name(&mut self) -> Option<String> {
        let n = self.0.iter().position(|b| *b == 0)?;
        let s = String::from_utf8_lossy(self.take(n)?).into_owned();
        self.take(1)?;
        Some(s)
    }
}

/// .NET writes the first three parts of an id with their bytes turned round.
fn guid(b: &[u8; 16]) -> String {
    let h = |r: &[usize]| r.iter().map(|i| format!("{:02x}", b[*i])).collect::<String>();
    format!("{}-{}-{}-{}-{}", h(&[3, 2, 1, 0]), h(&[5, 4]), h(&[7, 6]), h(&[8, 9]), h(&[10, 11, 12, 13, 14, 15]))
}

/// A BSON document or list. What it cannot read ends it, so a damaged file gives nothing in place of a wrong answer.
fn bson(b: &mut Bytes, is_list: bool, deep: usize) -> Option<Value> {
    let len = usize::try_from(b.int()?).ok()?.checked_sub(4)?;
    let mut b = Bytes(b.take(len)?);
    if deep > 32 {
        return None;
    }
    let (mut map, mut all) = (Map::new(), Vec::new());
    loop {
        let kind = b.take(1)?[0];
        if kind == 0 {
            break;
        }
        let name = b.name()?;
        let v = match kind {
            1 => f64::from_le_bytes(b.fixed()?).into(),
            2 => {
                let n = usize::try_from(b.int()?).ok()?;
                let s = b.take(n)?;
                String::from_utf8_lossy(s.strip_suffix(&[0]).unwrap_or(s)).into_owned().into()
            }
            3 => bson(&mut b, false, deep + 1)?,
            4 => bson(&mut b, true, deep + 1)?,
            5 => {
                let n = usize::try_from(b.int()?).ok()?;
                let sub = b.take(1)?[0];
                let x = b.take(n)?;
                match <&[u8; 16]>::try_from(x) {
                    Ok(x) if sub == 4 => guid(x).into(),
                    _ => Value::Null,
                }
            }
            7 => {
                b.take(12)?;
                Value::Null
            }
            8 => (b.take(1)?[0] != 0).into(),
            // milliseconds since 1970
            9 | 0x12 => i64::from_le_bytes(b.fixed()?).into(),
            0x0A | 0x7F | 0xFF => Value::Null,
            0x10 => b.int()?.into(),
            0x13 => {
                b.take(16)?;
                Value::Null
            }
            _ => return None,
        };
        if is_list {
            all.push(v);
        } else if !v.is_null() {
            map.insert(name, v);
        }
    }
    Some(if is_list { Value::Array(all) } else { Value::Object(map) })
}

/// Every document of a LiteDB 4 file. The pages are read one after the other, without its indexes, which are what breaks when a PC loses power.
fn documents(f: &[u8]) -> Result<Vec<Value>, String> {
    let head = f.get(..PAGE).ok_or("This is not a Playnite library")?;
    if &head[25..52] != b"** This is a LiteDB file **" {
        return Err("This is not a Playnite library".into());
    }
    if head[52] != 7 {
        return Err("This Playnite is newer than Requeue knows. Tell us, and the next version will read it".into());
    }
    let u32_at = |p: &[u8], at: usize| u32::from_le_bytes([p[at], p[at + 1], p[at + 2], p[at + 3]]);
    let u16_at = |p: &[u8], at: usize| u16::from_le_bytes([p[at], p[at + 1]]) as usize;
    // what follows the last page is Playnite's own undo, and holds old copies
    let last = u32_at(head, 59) as usize;
    let page = |n: u32| f.chunks_exact(PAGE).take(last + 1).nth(n as usize);
    let mut out = Vec::new();
    for p in f.chunks_exact(PAGE).take(last + 1).filter(|p| p[4] == 4) {
        let mut at = 25;
        for _ in 0..u16_at(p, 13) {
            if at + 8 > PAGE {
                break;
            }
            let (more, n) = (u32_at(p, at + 2), u16_at(p, at + 6));
            let Some(part) = p.get(at + 8..at + 8 + n) else { break };
            at += 8 + n;
            // a long document goes on in pages of its own
            let (mut doc, mut next, mut left) = (part.to_vec(), more, last);
            while next != u32::MAX && left > 0 {
                let Some(x) = page(next).filter(|x| x[4] == 5) else { break };
                doc.extend_from_slice(x.get(25..25 + u16_at(x, 13)).unwrap_or_default());
                next = u32_at(x, 9);
                left -= 1;
            }
            out.extend(bson(&mut Bytes(&doc), false, 0));
        }
    }
    Ok(out)
}

fn file(p: &Path) -> Result<Vec<Value>, String> {
    if p.metadata().is_ok_and(|m| m.len() > BIG) {
        return Err("The Playnite library is too large to read".into());
    }
    let b = std::fs::read(p).map_err(|e| match e.raw_os_error() {
        // Playnite keeps its files to itself while it is open
        Some(32 | 33) if cfg!(windows) => "Playnite is open. Close it, also from the icons beside the clock, and try again".to_string(),
        _ => format!("{} could not be read", p.display()),
    })?;
    documents(&b)
}

fn text(v: &Value, k: &str) -> String {
    v[k].as_str().unwrap_or_default().trim().to_string()
}

/// What an id stands for: the names of statuses, platforms and categories.
fn names(lib: &Path, f: &str) -> HashMap<String, String> {
    file(&lib.join(f)).unwrap_or_default().iter().map(|v| (text(v, "_id"), text(v, "Name"))).filter(|(_, n)| !n.is_empty()).collect()
}

fn machine(platforms: &[&String]) -> &'static str {
    let l: Vec<String> = platforms.iter().map(|p| p.to_lowercase()).collect();
    let any = |k: &[&str]| l.iter().any(|p| k.iter().any(|k| p.contains(k)));
    if l.is_empty() || any(&["pc", "windows", "dos", "linux", "macintosh"]) {
        ""
    } else if any(&["playstation", "sony"]) {
        "ps"
    } else if any(&["nintendo", "game boy", "wii"]) {
        "nin"
    } else if any(&["xbox"]) {
        "xbox"
    } else if any(&["android", "ios"]) {
        "phone"
    } else {
        "other"
    }
}

/// "2026-05-01T21:30:00+02:00" as Unix seconds. The add-ons write the time with or without its zone, and without one it is UTC.
fn stamp(s: &str) -> i64 {
    let n = |a: usize, b: usize| s.get(a..b).and_then(|x| x.parse::<i64>().ok());
    let (Some(y), Some(m), Some(d)) = (n(0, 4), n(5, 7), n(8, 10)) else { return 0 };
    if !(1980..2200).contains(&y) || !(1..=12).contains(&m) || !(1..=31).contains(&d) {
        return 0;
    }
    let clock = n(11, 13).unwrap_or(0) * 3600 + n(14, 16).unwrap_or(0) * 60 + n(17, 19).unwrap_or(0);
    let zone = s.get(19..).and_then(|z| z.rfind(['+', '-']).map(|i| &z[i..])).map_or(0, |z| {
        let p = |a: usize, b: usize| z.get(a..b).and_then(|x| x.parse::<i64>().ok()).unwrap_or(0);
        (p(1, 3) * 3600 + p(4, 6) * 60) * if z.starts_with('-') { -1 } else { 1 }
    });
    // days since 1970, counting years from March so that a leap day comes last
    let (y1, m1) = (if m < 3 { y - 1 } else { y }, (m + 9) % 12);
    let days = y1 * 365 + y1 / 4 - y1 / 100 + y1 / 400 + (m1 * 306 + 5) / 10 + d - 1 - 719_468;
    days * 86400 + clock - zone
}

/// The files that an add-on keeps, by the id of their game.
fn addon(root: &Path, dir: &str) -> HashMap<String, PathBuf> {
    list(&root.join("ExtensionsData").join(dir)).into_iter().filter(|p| p.extension().is_some_and(|e| e == "json")).filter_map(|p| Some((p.file_stem()?.to_str()?.to_lowercase(), p))).collect()
}

fn json(p: Option<&PathBuf>) -> Value {
    let read = |p: &PathBuf| {
        let b = std::fs::read(p).ok().filter(|b| b.len() < 32 << 20)?;
        serde_json::from_slice(b.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(&b)).ok()
    };
    p.and_then(read).unwrap_or_default()
}

fn sessions(v: &Value) -> Vec<(i64, u64)> {
    let mut l: Vec<_> = v["Items"].as_array().into_iter().flatten().map(|x| (stamp(x["DateSession"].as_str().unwrap_or_default()), x["ElapsedSeconds"].as_u64().unwrap_or(0) / 60)).filter(|x| x.0 > 0 && x.1 > 0 && x.1 < 48 * 60).collect();
    l.sort_unstable();
    l.dedup_by_key(|x| x.0);
    l
}

/// Unlocked ones, and how many there are. A list that the owner told the add-on to ignore is left alone.
fn marks(v: &Value) -> (Vec<(String, String, i64)>, usize) {
    if v["IsIgnored"].as_bool() == Some(true) {
        return Default::default();
    }
    let all: Vec<&Value> = v["Items"].as_array().into_iter().flatten().collect();
    // an unlocked one without a day carries a date from 1982 or before, or a day that does not exist
    let got = all.iter().filter_map(|a| Some((a, a["DateUnlocked"].as_str().filter(|d| !d.starts_with("0001"))?))).map(|(a, d)| (text(a, "ApiName"), text(a, "Name"), Some(stamp(d)).filter(|t| *t > 1_000_000_000).unwrap_or(0))).collect();
    (got, all.len())
}

/// What Playnite starts when the owner presses Play, or the most likely program in the folder when that is not a file.
fn program(v: &Value, dir: &Path) -> String {
    let said = v["GameActions"].as_array().into_iter().flatten().filter(|a| a["IsPlayAction"].as_bool() == Some(true)).map(|a| text(a, "Path").replace("{InstallDir}", &dir.to_string_lossy())).filter(|p| !p.is_empty() && !p.contains("://")).map(|p| dir.join(p)).find(|p| p.is_file());
    said.or_else(|| crate::found::main_exe(dir)).map(|p| p.to_string_lossy().into()).unwrap_or_default()
}

/// The folder of Playnite's data, whether the owner points at it, at the program beside it, or at the library inside it.
fn root(dir: &Path) -> Option<(PathBuf, PathBuf)> {
    let has = |l: &Path| l.join("games.db").is_file();
    if has(dir) {
        return Some((dir.parent().unwrap_or(dir).to_path_buf(), dir.to_path_buf()));
    }
    // the owner can keep the library somewhere else, and Playnite writes where
    let said = text(&json(Some(&dir.join("config.json"))), "DatabasePath");
    let roaming = std::env::var("APPDATA").unwrap_or_default();
    let said = said.replace("{PlayniteDir}", &dir.to_string_lossy()).replace("%AppData%", &roaming).replace("%APPDATA%", &roaming);
    let said = (!said.is_empty()).then(|| dir.join(said)).filter(|l| has(l));
    said.or_else(|| Some(dir.join("library")).filter(|l| has(l))).map(|l| (dir.to_path_buf(), l))
}

/// Playnite on this PC: installed for this person, or in the folder it is normally put in when it is portable.
pub fn here() -> Option<PathBuf> {
    ["APPDATA", "LOCALAPPDATA"].iter().filter_map(std::env::var_os).map(|d| PathBuf::from(d).join("Playnite")).find(|d| root(d).is_some())
}

/// Reads the whole library. `say` hears how many games are read out of how many.
pub fn read(dir: &Path, say: impl Fn(usize, usize)) -> Result<Library, String> {
    let (root, lib) = root(dir).ok_or("There is no Playnite library in this folder. Choose the folder that has “library” in it")?;
    let all = file(&lib.join("games.db"))?;
    let (status, platforms, groups) = (names(&lib, "completionstatuses.db"), names(&lib, "platforms.db"), names(&lib, "categories.db"));
    let (played, unlocked) = (addon(&root, SESSIONS), addon(&root, MARKS));
    let ids = |v: &Value, k: &str| -> Vec<String> { v[k].as_array().into_iter().flatten().filter_map(|x| x.as_str().map(str::to_string)).collect() };
    let games = all.iter().enumerate().filter_map(|(i, v)| {
        if i % 20 == 0 {
            say(i, all.len());
        }
        let (id, name) = (text(v, "_id"), text(v, "Name"));
        if name.is_empty() {
            return None;
        }
        let plugin = text(v, "PluginId");
        let store = STORES.iter().find(|s| s.0 == plugin).map_or("", |s| s.1);
        let dir = text(v, "InstallDirectory").replace("{PlayniteDir}", &root.to_string_lossy());
        let installed = v["IsInstalled"].as_bool().unwrap_or(false);
        let machine = machine(&ids(v, "PlatformIds").iter().filter_map(|p| platforms.get(p)).collect::<Vec<_>>());
        // only the games that will be added from their folder are weighed
        let own = installed && store.is_empty() && machine.is_empty() && !dir.is_empty();
        let here = own && Path::new(&dir).is_dir();
        let (marks, of) = marks(&json(unlocked.get(&id)));
        Some(Game {
            store,
            machine,
            here,
            size: if here { crate::found::folder_size(Path::new(&dir)) } else { 0 },
            exe: if here { program(v, Path::new(&dir)) } else { String::new() },
            dir,
            installed,
            hidden: v["Hidden"].as_bool().unwrap_or(false),
            minutes: v["Playtime"].as_f64().filter(|s| *s > 0.).map_or(0, |s| s as u64 / 60),
            last: v["LastActivity"].as_i64().unwrap_or(0).max(0) / 1000,
            status: status.get(&text(v, "CompletionStatusId")).cloned().unwrap_or_default(),
            score: v["UserScore"].as_u64().unwrap_or(0).min(100),
            year: text(v, "ReleaseDate").split('-').next().and_then(|y| y.parse().ok()).unwrap_or(0),
            notes: text(v, "Notes"),
            groups: ids(v, "CategoryIds").iter().filter_map(|c| groups.get(c).cloned()).collect(),
            sessions: sessions(&json(played.get(&id))),
            marks,
            of,
            id: text(v, "GameId"),
            name,
        })
    });
    Ok(Library { games: games.collect(), dir: root.to_string_lossy().into() })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `playnite-games.db` was written by LiteDB 4.1.4, the engine that Playnite uses, with games changed and removed after.
    #[test]
    fn a_library_from_the_real_engine() {
        let t = std::env::temp_dir().join(format!("loadout-playnite-{}", std::process::id()));
        let lib = t.join("library");
        std::fs::create_dir_all(&lib).unwrap();
        let from = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/playnite");
        for f in ["games.db", "completionstatuses.db", "platforms.db", "categories.db"] {
            let mut b = Vec::new();
            std::io::Read::read_to_end(&mut flate2::read::GzDecoder::new(std::fs::File::open(from.join(format!("{f}.gz"))).unwrap()), &mut b).unwrap();
            std::fs::write(lib.join(f), b).unwrap();
        }
        let id = "00000002-0000-0000-0000-000000000000";
        for (d, s) in [(SESSIONS, r#"{"Items":[{"DateSession":"2026-12-01T20:00:00Z","ElapsedSeconds":5400},{"DateSession":"2026-12-02T20:00:00+02:00","ElapsedSeconds":20}]}"#), (MARKS, "\u{feff}{\"Items\":[{\"Name\":\"A\",\"ApiName\":\"a1\",\"DateUnlocked\":\"2026-12-01T21:00:00Z\"},{\"Name\":\"B\",\"ApiName\":\"b1\",\"DateUnlocked\":null},{\"Name\":\"C\",\"DateUnlocked\":\"1982-12-15T00:00:00\"}]}")] {
            let d = t.join("ExtensionsData").join(d);
            std::fs::create_dir_all(&d).unwrap();
            std::fs::write(d.join(format!("{id}.json")), s).unwrap();
        }
        let l = read(&t, |_, _| {}).unwrap();
        // what the owner pointed at can also be the library itself
        assert_eq!(read(&lib, |_, _| {}).unwrap().games.len(), l.games.len());
        std::fs::remove_dir_all(&t).unwrap();
        assert_eq!(l.games.len(), 47);
        let g = |n: &str| l.games.iter().find(|g| g.name == n).unwrap();
        let h = g("Hades");
        assert_eq!((h.store, h.id.as_str(), h.minutes, h.score, h.status.as_str()), ("steam", "1145360", 97 * 60, 95, "Completed"));
        assert_eq!(h.last, 1_797_800_400);
        assert_eq!(h.groups, ["ألعاب قصيرة"]);
        let c = g("Celeste");
        assert_eq!((c.store, c.machine, c.minutes, c.status.as_str(), c.notes.as_str()), ("", "", 750, "Beaten", "Finish the <b>B-sides</b>"));
        assert_eq!(c.sessions, [(1_796_155_200, 90)]);
        assert_eq!(c.marks, [("a1".to_string(), "A".to_string(), 1_796_158_800), (String::new(), "C".to_string(), 0)]);
        assert_eq!(c.of, 3);
        assert_eq!((g("Persona 4").machine, g("Bloodborne").store, g("Hidden Thing").hidden), ("ps", "ps", true));
    }

    /// Reads the library in `PLAYNITE` and prints it: `PLAYNITE=... cargo test one_library -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn one_library() {
        println!("{}", serde_json::to_string(&read(Path::new(&std::env::var("PLAYNITE").unwrap()), |_, _| {}).unwrap()).unwrap());
    }

    #[test]
    fn damaged_files_give_nothing() {
        assert!(documents(b"").is_err());
        assert!(documents(&[0; PAGE]).is_err());
        let mut head = vec![0; PAGE * 2];
        head[25..52].copy_from_slice(b"** This is a LiteDB file **");
        head[52] = 7;
        head[59] = 9;
        // a page of data that says it holds more than there is
        head[PAGE + 4] = 4;
        head[PAGE + 13] = 200;
        head[PAGE + 27..PAGE + 33].copy_from_slice(&[1, 0, 0, 0, 255, 255]);
        assert_eq!(documents(&head).unwrap(), Vec::<Value>::new());
        for b in [&[5, 0, 0, 0, 0][..], &[255, 255, 255, 127, 2, 0], &[12, 0, 0, 0, 2, b'a', 0, 255, 255, 255, 255, 0], &[3, 0, 0, 0]] {
            let _ = bson(&mut Bytes(b), false, 0);
        }
    }

    #[test]
    fn times() {
        assert_eq!(stamp("1970-01-01"), 0); // before there was a Playnite
        assert_eq!(stamp("2000-03-01T00:00:00Z"), 951_868_800);
        assert_eq!(stamp("2024-02-29T12:00:00.1234567+02:00"), 1_709_200_800);
        assert_eq!(stamp("nonsense"), 0);
    }
}

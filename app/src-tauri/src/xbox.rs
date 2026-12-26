//! Xbox and Game Pass games that were played on this PC, also the ones that were removed since.
//! Three places remember them: the saves of the Xbox app, Windows' own count of what was in front, and its list of known games.
//! All of it is only read, and stays on this PC.

use crate::found::list;
use serde::Serialize;
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

/// What is left of one game. The dates are Unix seconds, 0 when nothing says.
#[derive(Debug, Default, Clone, Serialize, PartialEq)]
pub struct Trace {
    /// The name Windows gives the package, such as `Microsoft.624F8B84B80_8wekyb3d8bbwe`. Microsoft's store knows the game by it.
    pub family: String,
    /// The name of its folder, when only that is known.
    pub name: String,
    pub first: u64,
    pub last: u64,
    /// Minutes in front, as Windows counted them.
    pub minutes: u32,
    /// How many different days its saves are from.
    pub days: usize,
}

impl Trace {
    fn seen(&mut self, first: u64, last: u64) {
        if first > 0 && (self.first == 0 || first < self.first) {
            self.first = first;
        }
        self.last = self.last.max(last);
    }
}

/// A package family is a name, a line and the 13 letters of its maker.
fn family(s: &str) -> Option<String> {
    let (name, maker) = s.rsplit_once('_')?;
    let ok = name.len() > 2 && name.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'.' || c == b'-') && maker.len() == 13 && maker.bytes().all(|c| c.is_ascii_alphanumeric());
    // what comes with Windows is never a game
    let low = name.to_lowercase();
    (ok && !["microsoft.windows", "microsoftwindows", "windows.", "microsoft.xbox", "microsoft.gamingapp", "microsoft.net.", "microsoft.vclibs", "microsoft.ui."].iter().any(|p| low.starts_with(p))).then(|| s.to_string())
}

/// The game behind a program that Windows wrote down: an app by its family, or a path inside the folders of the Xbox app.
#[cfg_attr(not(windows), allow(dead_code))]
fn whose(program: &str) -> Option<(String, String)> {
    if let Some((f, _)) = program.split_once('!') {
        return family(f).map(|f| (f, String::new()));
    }
    let parts: Vec<&str> = program.split(['\\', '/']).collect();
    let after = |k: &str| parts.iter().position(|p| p.eq_ignore_ascii_case(k)).and_then(|i| parts.get(i + 1)).copied().filter(|_| parts.len() > 2);
    if let Some(full) = after("WindowsApps") {
        // name_version_machine_resource_maker
        let (name, maker) = (full.split('_').next()?, full.rsplit('_').next()?);
        return family(&format!("{name}_{maker}")).map(|f| (f, String::new()));
    }
    let folder = after("XboxGames").filter(|f| !f.eq_ignore_ascii_case("GameSave") && !f.to_lowercase().ends_with(".exe"))?;
    Some((String::new(), folder.to_string()))
}

/// The start of `containers.index`: which app the saves belong to, and when they last changed.
fn index(b: &[u8]) -> Option<(String, u64)> {
    let n = |at: usize| Some(u32::from_le_bytes(b.get(at..at + 4)?.try_into().ok()?) as usize);
    let mut at = 8;
    for _ in 0..3 {
        let len = n(at)?;
        if len > 512 {
            return None;
        }
        let s: Vec<u16> = b.get(at + 4..at + 4 + len * 2)?.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
        at += 4 + len * 2;
        if let Some(f) = String::from_utf16_lossy(&s).split_once('!').and_then(|(f, _)| family(f)) {
            let t = b.get(at..at + 8).map_or(0, |t| u64::from_le_bytes(t.try_into().unwrap_or_default()));
            return Some((f, (t / 10_000_000).saturating_sub(11_644_473_600)));
        }
    }
    None
}

/// The days its files are from, and what `containers.index` says.
fn saved(dir: &Path) -> (Trace, Option<String>) {
    let (mut t, mut who, mut days) = (Trace::default(), None, std::collections::BTreeSet::new());
    let mut todo = vec![(dir.to_path_buf(), 0)];
    let mut files = 0;
    while let Some((d, deep)) = todo.pop() {
        for p in list(&d) {
            let Ok(m) = p.symlink_metadata() else { continue };
            if m.is_dir() {
                if deep < 4 {
                    todo.push((p, deep + 1));
                }
                continue;
            }
            files += 1;
            if files > 5000 {
                return (t, who);
            }
            if p.file_name().is_some_and(|n| n == "containers.index") {
                if let Some((f, at)) = std::fs::read(&p).ok().filter(|b| b.len() < 4 << 20).and_then(|b| index(&b)) {
                    who = Some(f);
                    t.seen(at, at);
                }
                continue;
            }
            let at = m.modified().ok().and_then(|x| x.duration_since(UNIX_EPOCH).ok()).map_or(0, |x| x.as_secs());
            t.seen(at, at);
            days.insert(at / 86400);
        }
    }
    t.days = days.len();
    (t, who)
}

/// The saves of the Xbox app: one folder for each package, or, for newer games, one for each game beside the games themselves.
fn saves(packages: Option<&Path>, drives: &[PathBuf]) -> Vec<Trace> {
    let mut out = Vec::new();
    for p in packages.map(list).unwrap_or_default() {
        let Some(f) = p.file_name().and_then(|n| family(&n.to_string_lossy())) else { continue };
        let (t, _) = saved(&p.join("SystemAppData").join("wgs"));
        if t.last > 0 {
            out.push(Trace { family: f, ..t });
        }
    }
    for d in drives {
        for p in list(&d.join("XboxGames").join("GameSave").join("wgs")).into_iter().filter(|p| p.is_dir()) {
            let (t, who) = saved(&p);
            if let Some(f) = who.filter(|_| t.last > 0) {
                out.push(Trace { family: f, ..t });
            }
        }
    }
    out
}

/// One line for each game, with everything the places say about it together.
fn joined(all: Vec<Trace>) -> Vec<Trace> {
    let mut by: BTreeMap<String, Trace> = BTreeMap::new();
    for t in all {
        let k = if t.family.is_empty() { format!("?{}", t.name.to_lowercase()) } else { t.family.to_lowercase() };
        let x = by.entry(k).or_insert_with(|| Trace { family: t.family.clone(), name: t.name.clone(), ..Default::default() });
        x.seen(t.first, t.last);
        x.minutes += t.minutes;
        x.days = x.days.max(t.days);
    }
    let mut out: Vec<Trace> = by.into_values().collect();
    out.sort_by_key(|t| std::cmp::Reverse(t.last));
    out
}

pub fn traces(drives: &[PathBuf]) -> Vec<Trace> {
    let packages = std::env::var_os("LOCALAPPDATA").map(|l| PathBuf::from(l).join("Packages"));
    let mut all = saves(packages.as_deref(), drives);
    for (program, minutes, last) in crate::history::programs() {
        if let Some((family, name)) = whose(&program) {
            all.push(Trace { family, name, last, minutes, ..Default::default() });
        }
    }
    all.extend(known().iter().filter_map(|p| whose(p)).map(|(family, name)| Trace { family, name, ..Default::default() }));
    joined(all)
}

/// Programs that Windows took for games, with the place they were in.
#[cfg(windows)]
fn known() -> Vec<String> {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    let Ok(all) = RegKey::predef(HKEY_CURRENT_USER).open_subkey(r"System\GameConfigStore\Children") else { return vec![] };
    all.enum_keys().flatten().filter_map(|k| all.open_subkey(k).ok()?.get_value::<String, _>("MatchedExeFullPath").ok()).collect()
}

#[cfg(not(windows))]
fn known() -> Vec<String> {
    vec![]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    fn head(app: &str) -> Vec<u8> {
        let mut b = [14u32.to_le_bytes(), 1u32.to_le_bytes(), 0u32.to_le_bytes(), (app.len() as u32).to_le_bytes()].concat();
        b.extend(app.encode_utf16().flat_map(|c| c.to_le_bytes()));
        b.extend(((1_709_287_200u64 + 11_644_473_600) * 10_000_000).to_le_bytes());
        b
    }

    #[test]
    fn whose_program_it_was() {
        let w = |s: &str| whose(s);
        assert_eq!(w("Microsoft.624F8B84B80_8wekyb3d8bbwe!App"), Some(("Microsoft.624F8B84B80_8wekyb3d8bbwe".into(), String::new())));
        assert_eq!(w(r"C:\Program Files\WindowsApps\Maker.Game_1.2.0.0_x64__abcdefghjkmnp\Game.exe"), Some(("Maker.Game_abcdefghjkmnp".into(), String::new())));
        assert_eq!(w(r"D:\XboxGames\Hi-Fi RUSH\Content\Hi-Fi-RUSH.exe"), Some((String::new(), "Hi-Fi RUSH".into())));
        for no in [r"C:\Windows\explorer.exe", "Microsoft.WindowsCalculator_8wekyb3d8bbwe!App", "Microsoft.GamingApp_8wekyb3d8bbwe!Microsoft.Xbox.App", r"D:\XboxGames\GameSave\x", "!", "", "a!b"] {
            assert_eq!(w(no), None, "{no}");
        }
    }

    #[test]
    fn saves_of_games_that_are_gone() {
        let t = Tmp::new("xsave");
        t.put("Packages/Maker.Gone_abcdefghjkmnp/SystemAppData/wgs/0009_1/containers.index", head("Maker.Gone_abcdefghjkmnp!App"));
        t.put("Packages/Maker.Gone_abcdefghjkmnp/SystemAppData/wgs/0009_1/A1/B2", "save");
        t.put("Packages/Maker.Tool_abcdefghjkmnp/LocalState/x", "not a game");
        t.put("drive/XboxGames/GameSave/wgs/0009_2/containers.index", head("Other.New_abcdefghjkmnp!Game"));
        t.put("drive/XboxGames/GameSave/wgs/0009_3/containers.index", "broken");
        let a = joined(saves(Some(&t.0.join("Packages")), &[t.0.join("drive")]));
        assert_eq!(a.iter().map(|x| x.family.as_str()).collect::<Vec<_>>(), ["Maker.Gone_abcdefghjkmnp", "Other.New_abcdefghjkmnp"]);
        assert_eq!((a[0].first, a[0].days, a[1].last), (1_709_287_200, 1, 1_709_287_200));
    }

    #[test]
    fn one_line_for_each_game() {
        let x = |family: &str, name: &str, first, last, minutes| Trace { family: family.into(), name: name.into(), first, last, minutes, days: 0 };
        let a = joined(vec![x("A_1", "", 5, 9, 0), x("a_1", "", 0, 20, 60), x("", "Hi", 0, 0, 0), x("", "HI", 0, 3, 5)]);
        assert_eq!((a.len(), &a[0].family[..], a[0].first, a[0].last, a[0].minutes, a[1].minutes), (2, "A_1", 5, 20, 60, 5));
    }

    #[test]
    fn a_broken_index_is_left_alone() {
        for b in [vec![], vec![0xff; 40], head("x")] {
            assert_eq!(index(&b), None);
        }
    }
}

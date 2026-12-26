//! What this PC still remembers about play before Loadout was here, with dates: when achievements were unlocked, Steam's own
//! logs of games opening and closing, screenshots, and how long Windows saw each program in front. Everything is only read,
//! only for games in the library, and stays on the PC.

use crate::found::{list, text};
use crate::vdf::{parse_binary, parse_text, Node, Reader};
use crate::watch::Target;
use serde::Serialize;
use std::collections::{BTreeMap, HashMap};
use std::path::Path;

/// One time a game was open. Steam writes the PC's own clock, so the page turns it into a time.
#[derive(Debug, Serialize, PartialEq)]
pub struct Session {
    pub app: u32,
    pub from: String,
    pub to: String,
}

/// What Windows counted for one program.
#[derive(Debug, Default, Serialize, PartialEq)]
pub struct Seen {
    pub id: String,
    /// Time in front of the other windows.
    pub minutes: u32,
    /// Unix seconds.
    pub last: u64,
}

#[derive(Debug, Default, Serialize)]
pub struct Past {
    /// Unix seconds of every achievement, by Steam's number.
    pub unlocked: BTreeMap<u32, Vec<u64>>,
    pub shots: BTreeMap<u32, Vec<u64>>,
    pub sessions: Vec<Session>,
    pub windows: Vec<Seen>,
    /// Play time that a Unity game keeps in the registry instead of a file.
    pub prefs: Vec<Kept>,
}

#[derive(Debug, Default, Serialize, PartialEq)]
pub struct Kept {
    pub id: String,
    pub h: f64,
    pub sure: bool,
}

pub fn read(steam: Option<&Path>, games: &[Target]) -> Past {
    let mut p = Past { windows: windows(games), prefs: prefs(games), ..Default::default() };
    if let Some(root) = steam {
        if let Some(me) = crate::steam::account(root) {
            p.unlocked = unlocked(root, me.short);
            p.shots = shots(root, me.short);
        }
        p.sessions = sessions(root);
    }
    p
}

fn unlocked(root: &Path, me: u64) -> BTreeMap<u32, Vec<u64>> {
    let start = format!("UserGameStats_{me}_");
    list(&root.join("appcache/stats"))
        .iter()
        .filter_map(|f| {
            let id = f.file_name()?.to_str()?.strip_prefix(&start)?.strip_suffix(".bin")?.parse().ok()?;
            let n = parse_binary(&mut Reader::new(&std::fs::read(f).ok()?), None)?;
            let mut at: Vec<u64> = n
                .get("cache")?
                .items()
                .iter()
                .filter_map(|(_, s)| s.get("AchievementTimes"))
                .flat_map(|t| t.items().iter().filter_map(|(_, v)| if let Node::Int(n) = v { Some(*n) } else { None }))
                .filter(|t| *t > 1_000_000_000)
                .collect();
            at.sort_unstable();
            (!at.is_empty()).then_some((id, at))
        })
        .collect()
}

fn shots(root: &Path, me: u64) -> BTreeMap<u32, Vec<u64>> {
    let Some(n) = text(&root.join(format!("userdata/{me}/760/screenshots.vdf"))).map(|t| parse_text(&t)) else { return BTreeMap::new() };
    let all = n.get("screenshots").unwrap_or(&n);
    all.items()
        .iter()
        .filter_map(|(id, a)| {
            let at: Vec<u64> = a.items().iter().map(|(_, s)| s.num("creation")).filter(|t| *t > 1_000_000_000).collect();
            Some((id.parse().ok()?, at)).filter(|x| !x.1.is_empty())
        })
        .collect()
}

/// `[2026-12-01 20:11:05] AppID 620 ...` in its parts.
fn line(l: &str) -> Option<(&str, u32, &str)> {
    let (at, rest) = l.strip_prefix('[')?.split_once("] ")?;
    if at.len() != 19 || !at.is_ascii() {
        return None;
    }
    let (id, what) = rest.strip_prefix("AppID ")?.split_once(' ')?;
    Some((at, id.parse().ok()?, what))
}

/// Steam notes a game's programs in one log and its state in another. Either says when it was open.
fn sessions(root: &Path) -> Vec<Session> {
    let read = |name: &str| ["previous.txt", "txt"].iter().filter_map(|e| std::fs::read(root.join(format!("logs/{name}.{e}"))).ok()).map(|b| String::from_utf8_lossy(&b).into_owned()).collect::<String>();
    let mut out = tracked(&read("gameprocess_log"));
    out.extend(states(&read("content_log")));
    out.sort_by(|a, b| (a.app, &a.from).cmp(&(b.app, &b.from)));
    // the same evening from both logs is one session
    let mut one: Vec<Session> = Vec::new();
    for s in out {
        match one.last_mut() {
            Some(l) if l.app == s.app && s.from <= l.to => {
                if s.to > l.to {
                    l.to = s.to;
                }
            }
            _ => one.push(s),
        }
    }
    one
}

fn tracked(log: &str) -> Vec<Session> {
    let mut open: HashMap<u32, (String, Vec<String>)> = HashMap::new();
    let mut out = Vec::new();
    for (at, app, what) in log.lines().filter_map(line) {
        let pid = |after: &str| what.split_once(after).map(|x| x.1.split(|c: char| !c.is_ascii_digit()).next().unwrap_or("").to_string()).filter(|p| !p.is_empty());
        if let Some(p) = pid("adding PID ") {
            let e = open.entry(app).or_insert_with(|| (at.into(), vec![]));
            if !e.1.contains(&p) {
                e.1.push(p);
            }
        } else if let Some(p) = pid("no longer tracking PID ").or_else(|| pid("removing PID ")) {
            if let Some(e) = open.get_mut(&app) {
                e.1.retain(|x| *x != p);
                if e.1.is_empty() {
                    out.push(Session { app, from: open.remove(&app).unwrap().0, to: at.into() });
                }
            }
        }
    }
    out
}

fn states(log: &str) -> Vec<Session> {
    let mut open: HashMap<u32, String> = HashMap::new();
    let mut out = Vec::new();
    for (at, app, what) in log.lines().filter_map(line) {
        let Some(s) = what.strip_prefix("state changed : ") else { continue };
        if s.contains("App Running") {
            open.entry(app).or_insert_with(|| at.into());
        } else if let Some(from) = open.remove(&app) {
            out.push(Session { app, from, to: at.into() });
        }
    }
    out
}

/// One record of Windows' own count: how often a program was opened, how long it was in front, and when last.
#[cfg_attr(not(windows), allow(dead_code))]
fn count(b: &[u8]) -> Option<(u32, u32, u64)> {
    let n = |at: usize| Some(u32::from_le_bytes(b.get(at..at + 4)?.try_into().ok()?));
    if b.len() < 68 {
        return None;
    }
    let file_time = u64::from_le_bytes(b.get(60..68)?.try_into().ok()?);
    Some((n(4)?, n(12)? / 60_000, (file_time / 10_000_000).saturating_sub(11_644_473_600)))
}

/// Windows writes the names in this list with every letter moved by 13, and well-known folders by number.
#[cfg_attr(not(windows), allow(dead_code))]
fn name(s: &str) -> String {
    let s: String = s.chars().map(|c| match c {
        'a'..='z' => ((c as u8 - b'a' + 13) % 26 + b'a') as char,
        'A'..='Z' => ((c as u8 - b'A' + 13) % 26 + b'A') as char,
        c => c,
    }).collect();
    for (id, var) in [("{6D809377-6AF0-444B-8957-A3773F02200E}", "ProgramW6432"), ("{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}", "ProgramFiles(x86)")] {
        if let Some(rest) = s.strip_prefix(id) {
            return std::env::var(var).unwrap_or_default() + rest;
        }
    }
    s
}

/// Every game by its name written one way. A name of a few letters says too little.
#[cfg_attr(not(windows), allow(dead_code))]
fn names(games: &[Target]) -> HashMap<String, usize> {
    games.iter().enumerate().map(|(i, g)| (crate::book::words(&g.name).join(""), i)).filter(|x| x.0.len() > 4).collect()
}

/// The game a program belonged to by the names in its path. It also knows games that are gone from the PC.
#[cfg_attr(not(windows), allow(dead_code))]
fn by_name(exe: &str, names: &HashMap<String, usize>) -> Option<usize> {
    let parts: Vec<&str> = exe.split(['\\', '/']).collect();
    let file = parts.last()?.strip_suffix(".exe").or_else(|| parts.last()?.strip_suffix(".EXE"))?;
    if crate::found::is_helper(&format!("{file}.exe")) || ["setup", "\\windows\\"].iter().any(|x| exe.to_lowercase().contains(x)) {
        return None;
    }
    std::iter::once(file).chain(parts[..parts.len() - 1].iter().rev().copied()).find_map(|p| names.get(&crate::book::words(p).join("")).copied())
}

/// Unity's preferences: one key for each game under its maker, each value with a number after its name.
#[cfg(windows)]
fn prefs(games: &[Target]) -> Vec<Kept> {
    use winreg::{enums::{HKEY_CURRENT_USER, REG_DWORD}, RegKey};
    let names = names(games);
    let Ok(all) = RegKey::predef(HKEY_CURRENT_USER).open_subkey("Software") else { return vec![] };
    let mut out = Vec::new();
    for maker in all.enum_keys().flatten().filter(|m| m != "Microsoft" && m != "Classes") {
        let Ok(m) = all.open_subkey(&maker) else { continue };
        for game in m.enum_keys().flatten().take(200) {
            let Some(i) = names.get(&crate::book::words(&game).join("")) else { continue };
            let Ok(k) = m.open_subkey(&game) else { continue };
            let best = k.enum_values().flatten().filter(|(_, v)| v.vtype == REG_DWORD).filter_map(|(n, v)| crate::hours::named(n.rsplit_once("_h")?.0, number(&v.bytes)?)).max_by(|a, b| a.0.total_cmp(&b.0));
            // two years of seconds is more than anyone played
            if let Some((s, sure)) = best.filter(|b| (60.0..7e7).contains(&b.0)) {
                out.push(Kept { id: games[*i].id.clone(), h: (s / 36.0).round() / 100.0, sure });
            }
        }
    }
    out
}

#[cfg(not(windows))]
fn prefs(_: &[Target]) -> Vec<Kept> {
    vec![]
}

/// Unity writes a whole number in four bytes, and any other one as a double under the same type.
#[cfg_attr(not(windows), allow(dead_code))]
fn number(b: &[u8]) -> Option<f64> {
    match b.len() {
        4 => Some(i32::from_le_bytes(b.try_into().ok()?) as f64),
        8 => Some(f64::from_le_bytes(b.try_into().ok()?)),
        _ => None,
    }
}

/// Every program that Windows counted: where it was, minutes in front, and when it was last opened.
#[cfg(windows)]
pub fn programs() -> Vec<(String, u32, u64)> {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};
    let Ok(k) = RegKey::predef(HKEY_CURRENT_USER).open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Explorer\UserAssist\{CEBFF5CD-ACE2-4F4F-9178-9926F41749EA}\Count") else { return vec![] };
    k.enum_values().flatten().filter_map(|(n, v)| count(&v.bytes).map(|(_, minutes, last)| (name(&n), minutes, last))).collect()
}

#[cfg(not(windows))]
pub fn programs() -> Vec<(String, u32, u64)> {
    vec![]
}

fn windows(games: &[Target]) -> Vec<Seen> {
    let (folders, names) = (crate::watch::folders(games), names(games));
    let mut by: HashMap<usize, Seen> = HashMap::new();
    for (exe, minutes, last) in programs() {
        let Some(i) = crate::watch::owner(&exe, &folders).or_else(|| by_name(&exe, &names)) else { continue };
        let s = by.entry(i).or_insert_with(|| Seen { id: games[i].id.clone(), ..Default::default() });
        s.minutes += minutes;
        s.last = s.last.max(last);
    }
    by.into_values().filter(|s| s.last > 0).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    #[test]
    fn reads_when_games_were_open() {
        let t = Tmp::new("logs");
        t.put("logs/gameprocess_log.previous.txt", "[2026-03-01 20:00:00] AppID 620 adding PID 10 as a tracked process \"portal2.exe\"\n[2026-03-01 20:00:02] AppID 620 adding PID 11 as a tracked process \"\"\n[2026-03-01 21:30:00] AppID 620 no longer tracking PID 10, exit code 0\n");
        t.put("logs/gameprocess_log.txt", "[2026-03-01 21:31:00] AppID 620 no longer tracking PID 11, exit code 0\n[2026-03-05 10:00:00] AppID 70 adding PID 5 as a tracked process\nnonsense\n[bad] AppID x\n");
        t.put("logs/content_log.txt", "[2026-03-01 19:59:58] AppID 620 state changed : Fully Installed,App Running,\n[2026-03-01 21:31:01] AppID 620 state changed : Fully Installed,\n[2026-04-02 09:00:00] AppID 400 state changed : Fully Installed,App Running,\n[2026-04-02 09:45:00] AppID 400 state changed : Fully Installed,\n");
        let s = |app, from: &str, to: &str| Session { app, from: from.into(), to: to.into() };
        assert_eq!(sessions(&t.0), [s(400, "2026-04-02 09:00:00", "2026-04-02 09:45:00"), s(620, "2026-03-01 19:59:58", "2026-03-01 21:31:01")]);
    }

    #[test]
    fn reads_screenshots_and_windows_records() {
        let t = Tmp::new("shots");
        t.put("userdata/2/760/screenshots.vdf", "\"screenshots\" { \"620\" { \"0\" { \"creation\" \"1700000000\" } \"1\" { \"creation\" \"0\" } } \"shortcutnames\" { } }");
        assert_eq!(shots(&t.0, 2), BTreeMap::from([(620, vec![1_700_000_000])]));
        let mut b = [0u8; 72];
        b[4..8].copy_from_slice(&7u32.to_le_bytes());
        b[12..16].copy_from_slice(&(90 * 60_000u32).to_le_bytes());
        b[60..68].copy_from_slice(&((1_700_000_000u64 + 11_644_473_600) * 10_000_000).to_le_bytes());
        assert_eq!(count(&b), Some((7, 90, 1_700_000_000)));
        assert_eq!(count(&b[..40]), None);
        assert_eq!(name(r"Q:\Tnzrf\Unqrf.rkr"), r"D:\Games\Hades.exe");
        let g: Vec<Target> = ["Burnout 3: Takedown", "Katana ZERO", "Limbo"].iter().map(|n| Target { id: n.to_string(), dir: String::new(), steam: String::new(), name: n.to_string() }).collect();
        let all = names(&g);
        assert_eq!(by_name(r"D:\Games\Katana Zero\bin\game.exe", &all), Some(1));
        assert_eq!(by_name(r"E:\old\limbo.exe", &all), Some(2));
        assert_eq!(by_name(r"E:\Setups\Limbo\setup.exe", &all), None);
        assert_eq!(by_name(r"C:\Windows\notepad.exe", &all), None);
        assert_eq!((number(&5i32.to_le_bytes()), number(&2.5f64.to_le_bytes()), number(&[1])), (Some(5.0), Some(2.5), None));
    }
}

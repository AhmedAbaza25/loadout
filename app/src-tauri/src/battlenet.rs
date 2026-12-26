//! Battle.net, from the list its own agent keeps on this PC, so a game shows even when Windows' list of programs lost it.

use crate::found::{json, known_size, main_exe, str_of, Found};
use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// The agent's number for a game, the word Battle.net starts it with, and its name.
const GAMES: [(&str, &str, &str); 37] = [
    ("wow", "WoW", "World of Warcraft"),
    ("wow_classic", "WoW_wow_classic", "World of Warcraft Classic"),
    ("wow_classic_era", "WoW_wow_classic_era", "World of Warcraft Classic Era"),
    ("diablo3", "D3", "Diablo III"),
    ("s1", "S1", "StarCraft"),
    ("s2", "S2", "StarCraft II"),
    ("hs_beta", "WTCG", "Hearthstone"),
    ("heroes", "Hero", "Heroes of the Storm"),
    ("prometheus", "Pro", "Overwatch 2"),
    ("viper", "VIPR", "Call of Duty: Black Ops 4"),
    ("odin", "ODIN", "Call of Duty: Modern Warfare"),
    ("lazarus", "LAZR", "Call of Duty: Modern Warfare 2 Campaign Remastered"),
    ("zeus", "ZEUS", "Call of Duty: Black Ops Cold War"),
    ("fore", "FORE", "Call of Duty: Vanguard"),
    ("auks", "AUKS", "Call of Duty"),
    ("pinta", "PNTA", "Call of Duty: Modern Warfare III"),
    ("w1", "W1", "Warcraft: Orcs & Humans"),
    ("w2", "W2", "Warcraft II: Battle.net Edition"),
    ("w1r", "W1R", "Warcraft: Remastered"),
    ("w2r", "W2R", "Warcraft II: Remastered"),
    ("w3", "W3", "Warcraft III: Reforged"),
    ("gryphon", "GRY", "Warcraft Rumble"),
    ("d1", "D1", "Diablo"),
    ("osi", "OSI", "Diablo II: Resurrected"),
    ("anbs", "ANBS", "Diablo Immortal"),
    ("fen", "Fen", "Diablo IV"),
    ("fenris", "Fen", "Diablo IV"),
    ("rtro", "RTRO", "Blizzard Arcade Collection"),
    ("wlby", "WLBY", "Crash Bandicoot 4: It's About Time"),
    ("aris", "ARIS", "DOOM: The Dark Ages"),
    ("scorpio", "SCOR", "Sea of Thieves"),
    ("scor", "SCOR", "Sea of Thieves"),
    ("arkansas", "ARK", "The Outer Worlds 2"),
    ("ark", "ARK", "The Outer Worlds 2"),
    ("libra", "LBRA", "Tony Hawk's Pro Skater 3 + 4"),
    ("lbra", "LBRA", "Tony Hawk's Pro Skater 3 + 4"),
    ("aqua", "AQUA", "Avowed"),
];

/// Some numbers end in a language, such as `diablo3_engb`.
fn known(id: &str) -> Option<&'static (&'static str, &'static str, &'static str)> {
    let id = id.to_lowercase();
    let at = |x: &str| GAMES.iter().find(|g| g.0 == x);
    at(&id).or_else(|| id.rsplit_once('_').filter(|(_, l)| l.len() == 4).and_then(|(a, _)| at(a)))
}

/// One field of the agent's file: its number and what is in it. The file is a protocol buffer, and only what is needed
/// here is read from it. Anything that does not fit ends the reading instead of guessing.
enum Field<'a> {
    Number(u64),
    Bytes(&'a [u8]),
}

fn fields(mut b: &[u8]) -> Vec<(u64, Field<'_>)> {
    fn number(b: &mut &[u8]) -> Option<u64> {
        let mut n = 0u64;
        for i in 0..10 {
            let (c, rest) = b.split_first()?;
            *b = rest;
            n |= ((c & 127) as u64).checked_shl(i * 7)?;
            if c & 128 == 0 {
                return Some(n);
            }
        }
        None
    }
    fn take<'a>(b: &mut &'a [u8], n: usize) -> Option<&'a [u8]> {
        let r = b.get(..n)?;
        *b = &b[n..];
        Some(r)
    }
    let mut out = vec![];
    while !b.is_empty() {
        let Some(tag) = number(&mut b) else { break };
        let f = match tag & 7 {
            0 => number(&mut b).map(Field::Number),
            1 => take(&mut b, 8).map(|_| Field::Number(0)),
            2 => number(&mut b).and_then(|n| take(&mut b, usize::try_from(n).ok()?)).map(Field::Bytes),
            5 => take(&mut b, 4).map(|_| Field::Number(0)),
            _ => None,
        };
        let Some(f) = f else { break };
        out.push((tag >> 3, f));
    }
    out
}

fn inside<'a>(b: &'a [u8], n: u64) -> &'a [u8] {
    fields(b).into_iter().find_map(|(k, f)| match f { Field::Bytes(b) if k == n => Some(b), _ => None }).unwrap_or_default()
}
fn word(b: &[u8], n: u64) -> String {
    String::from_utf8_lossy(inside(b, n)).into_owned()
}
fn yes(b: &[u8], n: u64) -> bool {
    fields(b).iter().any(|(k, f)| *k == n && matches!(f, Field::Number(1..)))
}

/// One product of the agent: its number, its code, its folder, and whether its files are in place.
#[derive(Debug, PartialEq)]
pub struct Product {
    pub id: String,
    pub code: String,
    pub dir: String,
    pub ready: bool,
}

pub fn products(b: &[u8]) -> Vec<Product> {
    fields(b)
        .into_iter()
        .filter_map(|(k, f)| match f {
            Field::Bytes(p) if k == 1 => {
                let state = inside(inside(p, 4), 1);
                Some(Product { id: word(p, 1), code: word(p, 2), dir: word(inside(p, 3), 1), ready: yes(state, 1) || yes(state, 2) })
            }
            _ => None,
        })
        .filter(|p| !matches!(p.id.to_lowercase().as_str(), "" | "agent" | "bna" | "battle.net" | "battle_net") && !matches!(p.code.to_lowercase().as_str(), "agent" | "bna"))
        .collect()
}

/// When each game was last played, from the launcher's own settings.
fn played(config: &Path) -> HashMap<String, u64> {
    let v = json(config).unwrap_or_default();
    v["Games"].as_object().into_iter().flatten().filter_map(|(k, g)| Some((k.to_lowercase(), str_of(g, "LastPlayed").parse::<u64>().ok().or_else(|| g["LastPlayed"].as_u64())?))).collect()
}

pub fn flat(p: &str) -> String {
    p.replace('/', "\\").trim_end_matches('\\').to_lowercase()
}

/// `listed` is what Windows' list of programs gave. `exe` is Battle.net itself, which starts its games so that they are signed in.
pub fn join(listed: Vec<Found>, db: &Path, config: &Path, exe: &str) -> Vec<Found> {
    let last = played(config);
    let mut out = listed;
    let mut codes: HashMap<String, &'static str> = HashMap::new();
    for p in products(&std::fs::read(db).unwrap_or_default()) {
        let k = known(&p.id).or_else(|| known(&p.code));
        if let Some(k) = k {
            codes.insert(p.id.to_lowercase(), k.1);
        }
        let mut dir = PathBuf::from(if cfg!(windows) { p.dir.replace('/', "\\").trim_end_matches('\\').to_string() } else { p.dir.clone() });
        if p.dir.len() < 4 || !p.ready || !dir.is_dir() {
            continue;
        }
        // the games of World of Warcraft share one folder, and each has its own inside it
        let own = match k.map(|k| k.0) { Some("wow") => "_retail_", Some("wow_classic") => "_classic_", Some("wow_classic_era") => "_classic_era_", _ => "" };
        if !own.is_empty() && dir.join(own).is_dir() {
            dir = dir.join(own);
        }
        let path = dir.to_string_lossy().to_string();
        let name = k.map_or_else(|| Path::new(&p.dir).file_name().unwrap_or_default().to_string_lossy().into_owned(), |k| k.2.to_string());
        if let Some(g) = out.iter_mut().find(|g| g.id.eq_ignore_ascii_case(&p.id)) {
            g.path = path;
        } else if !out.iter().any(|g| flat(&g.path) == flat(&path)) {
            out.push(Found { src: "battlenet", id: p.id, name, installed: true, size: known_size(&dir), path, ..Default::default() });
        }
    }
    for g in &mut out {
        let id = g.id.to_lowercase();
        g.last = g.last.max(last.get(&id).copied().unwrap_or(0));
        let code = codes.get(&id).copied().or_else(|| known(&id).map(|k| k.1));
        g.launch = match code {
            Some(c) if !exe.is_empty() => format!("{exe}|--exec=\"launch {c}\""),
            _ => main_exe(Path::new(&g.path)).map(|p| p.to_string_lossy().into_owned()).unwrap_or_default(),
        };
    }
    out
}

/// What the files say, for finding out why a game is missing.
pub fn seen([db, config]: &[PathBuf; 2]) -> serde_json::Value {
    let b = std::fs::read(db);
    serde_json::json!({
        "list": match &b { Ok(b) => format!("{} bytes", b.len()), Err(e) => e.kind().to_string() },
        "products": b.map(|b| products(&b)).unwrap_or_default().iter().map(|p| serde_json::json!({ "id": p.id, "code": p.code, "dir": p.dir, "ready": p.ready, "there": Path::new(&p.dir).is_dir() })).collect::<Vec<_>>(),
        "settings": played(config).len(),
    })
}

/// The agent's list and the launcher's settings.
pub fn files() -> [PathBuf; 2] {
    let var = |n: &str| PathBuf::from(std::env::var_os(n).unwrap_or_default());
    [var("ProgramData").join("Battle.net/Agent/product.db"), var("APPDATA").join("Battle.net/Battle.net.config")]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    fn put(n: u8, b: &[u8]) -> Vec<u8> {
        let mut o = vec![n << 3 | 2];
        let mut l = b.len();
        while l > 127 {
            o.push((l & 127) as u8 | 128);
            l >>= 7;
        }
        o.push(l as u8);
        o.extend(b);
        o
    }
    fn product(id: &str, code: &str, dir: &str, state: &[u8]) -> Vec<u8> {
        put(1, &[put(1, id.as_bytes()), put(2, code.as_bytes()), put(3, &[put(1, dir.as_bytes()), put(2, b"eu")].concat()), put(4, &put(1, state)), vec![9 << 3 | 1, 0, 0, 0, 0, 0, 0, 0, 0]].concat())
    }

    #[test]
    fn reads_the_agents_list() {
        let t = Tmp::new("bnet");
        let dir = |n: &str| t.0.join(n).to_string_lossy().to_string();
        t.put("D4/Diablo IV.exe", "x");
        t.put("wow/_retail_/Wow.exe", "x");
        t.put("wow/_classic_/WowClassic.exe", "x");
        t.put("new/New.exe", "x");
        t.put("hs/Hearthstone.exe", "x");
        let ok: &[u8] = &[8, 1, 16, 1, 24, 1];
        let db = t.put("product.db", [
            product("agent", "agent", &dir("agent"), ok), product("fenris", "fenris", &dir("D4"), ok), product("wow_enus", "wow", &dir("wow"), ok), product("wow_classic", "wow_classic", &dir("wow"), ok),
            product("s2", "s2", &dir("gone"), ok), product("osi", "osi", &dir("new"), &[8, 0, 16, 0]), product("future", "future", &dir("new"), &[16, 1]), product("hs_beta", "hsb", &dir("hs"), ok),
        ].concat());
        let config = t.put("Battle.net.config", r#"{"Client":{},"Games":{"fenris":{"LastPlayed":"1700000000","ServerUid":"fenris"},"battle_net":{}}}"#);
        let listed = vec![Found { src: "battlenet", id: "hs_beta".into(), name: "Hearthstone".into(), installed: true, path: dir("hs"), size: 5, ..Default::default() }];
        let a = join(listed, &db, &config, r"C:\Battle.net\Battle.net.exe");
        assert_eq!(a.iter().map(|g| g.name.as_str()).collect::<Vec<_>>(), ["Hearthstone", "Diablo IV", "World of Warcraft", "World of Warcraft Classic", "new"]);
        assert_eq!((a[1].launch.as_str(), a[1].last), (r#"C:\Battle.net\Battle.net.exe|--exec="launch Fen""#, 1_700_000_000));
        assert!(a[2].path.ends_with("_retail_") && a[3].path.ends_with("_classic_"));
        assert_eq!(a[0].size, 5);
        // a game this list does not know starts by its own program
        assert!(a[4].launch.ends_with("New.exe"));
    }

    #[test]
    fn a_broken_list_stops_the_reading() {
        let good = product("s1", "s1", "/x", &[8, 1]);
        for n in 0..good.len() {
            products(&good[..n]);
        }
        products(&[0xff; 64]);
        products(&[10, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 1]);
        assert_eq!(products(&good).len(), 1);
    }
}

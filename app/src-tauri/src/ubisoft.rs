//! Ubisoft Connect keeps the owner's library on the PC, installed or not: `cache/configuration/configurations` describes
//! each product, and `cache/ownership/<account>` lists the numbers the account owns. Both are only read.

use crate::found::Found;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};

const LARGE: u64 = 64 << 20;

/// The fields of one protobuf message: its number, and either a number or bytes.
enum Field<'a> {
    Num(u64),
    Bytes(&'a [u8]),
}

fn varint(b: &[u8], at: &mut usize) -> Option<u64> {
    let mut n = 0u64;
    for shift in (0..64).step_by(7) {
        let c = *b.get(*at)?;
        *at += 1;
        n |= u64::from(c & 0x7f) << shift;
        if c < 0x80 {
            return Some(n);
        }
    }
    None
}

/// Stops at the first byte that makes no sense and keeps what came before it.
fn fields(b: &[u8]) -> Vec<(u64, Field<'_>)> {
    let (mut out, mut at) = (vec![], 0);
    while at < b.len() {
        let Some(tag) = varint(b, &mut at) else { break };
        let f = match tag & 7 {
            0 => varint(b, &mut at).map(Field::Num),
            2 => varint(b, &mut at).and_then(|n| {
                let end = at.checked_add(usize::try_from(n).ok()?)?;
                let s = b.get(at..end)?;
                at = end;
                Some(Field::Bytes(s))
            }),
            k @ (1 | 5) => {
                at += if k == 1 { 8 } else { 4 };
                (at <= b.len()).then_some(Field::Num(0))
            }
            _ => None,
        };
        match f {
            Some(f) if tag >> 3 > 0 => out.push((tag >> 3, f)),
            _ => break,
        }
    }
    out
}

#[derive(Default)]
struct Product {
    keys: HashSet<String>,
    values: HashMap<String, String>,
    addons: Vec<u64>,
}

/// The few lines of the description that matter. Lists and long texts of YAML are walked over, not understood.
fn describe(yaml: &str) -> Product {
    let mut p = Product::default();
    let mut open: Vec<(usize, String)> = vec![];
    for line in yaml.lines() {
        let bare = line.trim_start();
        if bare.is_empty() || bare.starts_with('#') {
            continue;
        }
        let mut depth = line.len() - bare.len();
        let mut rest = bare;
        while let Some(r) = rest.strip_prefix("- ") {
            depth += 2;
            rest = r;
        }
        let Some((k, v)) = rest.split_once(':').filter(|(k, v)| !k.contains([' ', '"']) && (v.is_empty() || v.starts_with(' '))) else { continue };
        open.retain(|o| o.0 < depth);
        let path = open.iter().map(|o| o.1.as_str()).chain([k]).collect::<Vec<_>>().join(".");
        let v = v.trim();
        let v = match v.chars().next() {
            Some(q @ ('"' | '\'')) => v[1..].split(q).next().unwrap_or(""),
            _ => v.split(" #").next().unwrap_or("").trim(),
        };
        if path == "root.addons.id" {
            p.addons.extend(v.parse::<u64>());
        }
        if !v.is_empty() {
            p.values.entry(path.clone()).or_insert_with(|| v.to_string());
        }
        p.keys.insert(path);
        open.push((depth, k.to_string()));
    }
    p
}

impl Product {
    /// A value, or what it stands for when it is a key into the texts.
    fn text(&self, k: &str) -> &str {
        let v = self.values.get(k).map_or("", |s| s);
        self.values.get(&format!("localizations.default.{v}")).map_or(v, |s| s)
    }

    fn name(&self) -> String {
        ["root.name", "root.installer.game_identifier", "localizations.default.GAMENAME"]
            .iter()
            .map(|k| self.text(k).replace(['™', '®', '©'], "").trim().to_string())
            .find(|n| !["", "gamename", "l1", "name", "ubisoft game"].contains(&n.to_lowercase().as_str()))
            .unwrap_or_default()
    }
}

/// The numbers an account owns. The file starts with a signature of 0x108 bytes.
fn owned(b: &[u8]) -> HashSet<u64> {
    let nums = |m: &[u8]| fields(m).into_iter().filter_map(|(n, f)| match f { Field::Num(v) if n < 3 && v > 0 => Some(v), _ => None }).collect::<Vec<_>>();
    fields(b.get(0x108..).unwrap_or(&[])).into_iter().filter_map(|(n, f)| match f { Field::Bytes(m) if n == 1 => Some(nums(m)), _ => None }).flatten().collect()
}

/// The owner's games. Without a list of what is owned, everything that Ubisoft Connect remembers counts.
fn games(conf: &[u8], own: &HashSet<u64>) -> Vec<Found> {
    let mut addons: HashSet<u64> = HashSet::new();
    let mut all = vec![];
    for (_, f) in fields(conf) {
        let Field::Bytes(m) = f else { continue };
        let (mut id, mut id2, mut p) = (0, 0, None);
        for (n, f) in fields(m) {
            match (n, f) {
                (1, Field::Num(v)) => id = v,
                (2, Field::Num(v)) => id2 = v,
                (3, Field::Bytes(b)) => p = Some(describe(&String::from_utf8_lossy(b))),
                _ => {}
            }
        }
        let Some(p) = p.filter(|_| id > 0) else { continue };
        addons.extend(p.addons.iter().filter(|a| **a != id));
        all.push((id, id2, p));
    }
    let mut seen = HashSet::new();
    all.iter()
        .filter(|(id, id2, _)| !addons.contains(id) && (own.is_empty() || own.contains(id) || *id2 > 0 && own.contains(id2)))
        // what runs through Steam or another store is that store's, and an add-on has nothing to start
        .filter(|(_, _, p)| p.keys.contains("root.start_game") && !p.keys.contains("root.third_party_platform") && p.values.get("root.is_ulc").is_none_or(|v| v != "true"))
        .filter_map(|(id, _, p)| {
            let name = p.name();
            (!name.is_empty() && seen.insert(name.to_lowercase())).then(|| Found { src: "ubisoft", id: id.to_string(), name, launch: format!("uplay://launch/{id}/0"), ..Default::default() })
        })
        .collect()
}

fn small(p: &Path) -> Option<Vec<u8>> {
    std::fs::metadata(p).ok().filter(|m| m.is_file() && m.len() < LARGE).and_then(|_| std::fs::read(p).ok())
}

/// `dirs` are the places where Ubisoft Connect may keep its cache: its own folder and the one of the user.
pub fn library(dirs: &[PathBuf]) -> Vec<Found> {
    let own = dirs.iter().flat_map(|d| crate::found::list(&d.join("cache/ownership"))).filter_map(|f| small(&f)).flat_map(|b| owned(&b)).collect();
    dirs.iter().filter_map(|d| small(&d.join("cache/configuration/configurations"))).map(|b| games(&b, &own)).find(|g| !g.is_empty()).unwrap_or_default()
}

/// What is installed, then the rest of the library.
pub fn join(mut here: Vec<Found>, all: Vec<Found>) -> Vec<Found> {
    let plain = |n: &str| n.chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect::<String>();
    for g in all {
        match here.iter_mut().find(|h| h.id == g.id || plain(&h.name) == plain(&g.name)) {
            Some(h) if h.id == g.id => h.name = g.name,
            Some(_) => {}
            None => here.push(g),
        }
    }
    here
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    fn num(mut n: u64) -> Vec<u8> {
        let mut o = vec![];
        while n > 127 {
            o.push(n as u8 | 0x80);
            n >>= 7;
        }
        o.push(n as u8);
        o
    }
    fn part(tag: u8, b: &[u8]) -> Vec<u8> {
        [vec![tag], num(b.len() as u64), b.to_vec()].concat()
    }
    fn product(id: u64, yaml: &str) -> Vec<u8> {
        part(0x0a, &[vec![0x08], num(id), vec![0x10], num(id), part(0x1a, yaml.as_bytes())].concat())
    }

    #[test]
    fn games_that_are_not_installed() {
        let start = "  start_game:\n    online:\n      executables:\n        - path:\n            relative: a.exe\n";
        let conf = [
            product(720, &format!("version: 2.0\nroot:\n  name: l1\n  background_image: BACK\n{start}  addons:\n    - id: 721\n      is_visible: yes\nlocalizations:\n  default:\n    l1: \"Assassin's Creed® Unity\"\n    BACK: a.jpg\n")),
            product(721, &format!("root:\n  name: Season Pass\n{start}")),
            product(4, &format!("root:\n  name: 'Far Cry® 3'\n{start}")),
            product(5, &format!("root:\n  name: Not owned\n{start}")),
            product(6, &format!("root:\n  name: On Steam\n  third_party_platform:\n    name: Steam\n{start}")),
            product(7, &format!("root:\n  name: A pack\n  is_ulc: true\n{start}")),
            product(8, "root:\n  name: Nothing to start\n"),
            product(70_000, &format!("root:\n  name: GAMENAME\n  installer:\n    game_identifier: Rayman Legends\n{start}")),
        ]
        .concat();
        let mut own = vec![9u8; 0x108];
        for id in [720u64, 721, 4, 6, 7, 8, 70_000] {
            own.extend(part(0x0a, &[vec![0x08], num(id), vec![0x10], num(id), part(0x22, b"x")].concat()));
        }
        let t = Tmp::new("ubi");
        std::fs::create_dir_all(t.0.join("cache/ownership")).unwrap();
        std::fs::create_dir_all(t.0.join("cache/configuration")).unwrap();
        std::fs::write(t.0.join("cache/configuration/configurations"), &conf).unwrap();
        let names = |g: &[Found]| g.iter().map(|g| (g.id.clone(), g.name.clone(), g.installed)).collect::<Vec<_>>();
        assert_eq!(library(&[t.0.clone()]).len(), 4, "no list of what is owned");
        std::fs::write(t.0.join("cache/ownership/me"), &own).unwrap();
        let all = library(&[PathBuf::from("/nowhere"), t.0.clone()]);
        let row = |a: &str, b: &str, c| (a.to_string(), b.to_string(), c);
        assert_eq!(names(&all), [row("720", "Assassin's Creed Unity", false), row("4", "Far Cry 3", false), row("70000", "Rayman Legends", false)]);
        let here = vec![Found { src: "ubisoft", id: "4".into(), name: "FC3".into(), installed: true, ..Default::default() }, Found { src: "ubisoft", id: "99".into(), name: "Rayman® Legends".into(), installed: true, ..Default::default() }];
        assert_eq!(names(&join(here, all)), [row("4", "Far Cry 3", true), row("99", "Rayman® Legends", true), row("720", "Assassin's Creed Unity", false)]);
    }

    #[test]
    fn a_broken_file_is_not_a_crash() {
        let own = HashSet::new();
        for n in 0..600usize {
            let b: Vec<u8> = (0..n).map(|i| (i.wrapping_mul(2_654_435_761).wrapping_add(n * 7) >> 5) as u8).collect();
            games(&b, &own);
            owned(&b);
        }
        assert!(games(&[0x0a, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x01], &own).is_empty());
    }
}

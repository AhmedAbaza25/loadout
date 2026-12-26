//! About 25,000 games of old consoles and of DOS, with a scan of each one's box and a picture from inside it. The names come from
//! the thumbnail collection of the Libretro project and travel with the app, packed, in a third of a megabyte
//! (`app/old-games.py` makes the list again). It is unpacked only for the moment it is asked, and a picture is only an address here:
//! the page loads it when it shows the game.

use crate::book::{plain, words};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::Read;

const LIST: &[u8] = include_bytes!("../data/old-games.gz");
const FROM: &str = "https://raw.githubusercontent.com/libretro-thumbnails";
/// How each part of the list is called, and where the owner may say they played it.
const ON: [(&str, &str, &str); 26] = [
    ("ps2", "PlayStation 2", "ps"), ("xb", "Xbox", "xbox"), ("gc", "GameCube", "nin"), ("wii", "Wii", "nin"), ("ps3", "PlayStation 3", "ps"), ("x360", "Xbox 360", "xbox"), ("wiiu", "Wii U", "nin"), ("dos", "DOS", "pc"),
    ("scumm", "PC", "pc"), ("psp", "PSP", "ps"), ("vita", "PlayStation Vita", "ps"), ("ps1", "PlayStation", "ps"), ("dc", "Dreamcast", "other"), ("sat", "Saturn", "other"), ("n64", "Nintendo 64", "nin"),
    ("md", "Mega Drive", "other"), ("snes", "Super Nintendo", "nin"), ("nes", "NES", "nin"), ("3ds", "Nintendo 3DS", "nin"), ("nds", "Nintendo DS", "nin"), ("gba", "Game Boy Advance", "nin"), ("gbc", "Game Boy Color", "nin"),
    ("gb", "Game Boy", "nin"), ("scd", "Mega-CD", "other"), ("sms", "Master System", "other"), ("ami", "Amiga", "other"),
];

#[derive(Serialize, Debug, PartialEq, Clone)]
pub struct Old {
    pub name: String,
    pub on: &'static str,
    /// The box, front side.
    pub tall: String,
    /// A picture from inside the game, small and as sharp as the machine was.
    pub shot: String,
}

#[derive(Deserialize)]
pub struct Ask {
    pub t: String,
    #[serde(default)]
    pub at: String,
}

struct Line<'a> {
    name: String,
    place: usize,
    part: (&'a str, &'a str),
    boxed: String,
    shot: String,
}

fn text() -> String {
    let mut s = String::new();
    let _ = flate2::read::GzDecoder::new(LIST).read_to_string(&mut s);
    s
}

/// "Legend of Zelda, The - Majora's Mask" is how the collection writes it.
fn spoken(n: &str) -> String {
    let n = n.replace("_ ", ": ").replace('_', " ").replace(" - ", ": ");
    let (head, rest) = n.split_once(": ").map_or((n.as_str(), None), |(a, b)| (a, Some(b)));
    let head = ["The", "A", "An"].iter().find_map(|a| head.strip_suffix(&format!(", {a}")).map(|h| format!("{a} {h}"))).unwrap_or(head.into());
    rest.map_or(head.clone(), |r| format!("{head}: {r}"))
}

fn lines(s: &str, mut each: impl FnMut(Line)) {
    let (mut place, mut part) = (0, ("", ""));
    for l in s.lines() {
        let mut c = l.split('\t');
        let (Some(name), Some(b)) = (c.next(), c.next()) else { continue };
        let third = c.next();
        if let Some(i) = name.strip_prefix('#').and_then(|k| ON.iter().position(|o| o.0 == k)) {
            (place, part) = (i, (b, third.unwrap_or("")));
            continue;
        }
        let whole = |x: &str| x.strip_prefix('=').map(|r| format!("{name}{r}")).unwrap_or(x.into());
        // no third column: there is no picture from inside. An empty one: it is named like the box
        let shot = third.map(|t| if t.is_empty() { whole(b) } else { whole(t) }).unwrap_or_default();
        each(Line { name: spoken(name), place, part, boxed: whole(b), shot });
    }
}

fn address((repo, at): (&str, &str), dir: &str, file: &str) -> String {
    if file.is_empty() {
        return String::new();
    }
    let safe: String = file.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-._~".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect();
    format!("{FROM}/{repo}/{at}/{dir}/{safe}.png")
}

fn give(l: Line) -> Old {
    Old { on: ON[l.place].1, tall: address(l.part, "Named_Boxarts", &l.boxed), shot: address(l.part, "Named_Snaps", &l.shot), name: l.name }
}

/// The box of each game, when the list has one with the same name. The machine the owner played it on goes first.
pub fn art(asks: &[Ask]) -> Vec<Option<Old>> {
    let mut want: HashMap<String, Vec<usize>> = HashMap::new();
    for (i, a) in asks.iter().enumerate() {
        let w = words(&a.t);
        let (x, y) = (w.join(""), plain(&w));
        if x.len() > 1 {
            want.entry(x.clone()).or_default().push(i);
            if y != x && y.len() > 3 {
                want.entry(y).or_default().push(i);
            }
        }
    }
    let mut best: Vec<Option<(usize, Old)>> = vec![None; asks.len()];
    if want.is_empty() {
        return vec![None; asks.len()];
    }
    lines(&text(), |l| {
        let Some(at) = want.get(&words(&l.name).join("")) else { return };
        let (place, o) = (l.place, give(l));
        for &i in at {
            let rank = place + if asks[i].at == ON[place].2 { 0 } else { 100 };
            if best[i].as_ref().is_none_or(|b| rank < b.0) {
                best[i] = Some((rank, o.clone()));
            }
        }
    });
    best.into_iter().map(|b| b.map(|b| b.1)).collect()
}

/// Old games whose name holds every word of `q`, each name once.
pub fn search(q: &str) -> Vec<Old> {
    let q = words(q);
    let whole = q.join(" ");
    if whole.len() < 2 {
        return vec![];
    }
    let mut hits: HashMap<String, ((u8, usize, usize), Old)> = HashMap::new();
    lines(&text(), |l| {
        let w = words(&l.name);
        if !q.iter().all(|x| w.iter().any(|y| y.starts_with(x.as_str()))) {
            return;
        }
        let n = w.join(" ");
        let rank = (if n == whole { 0 } else if n.starts_with(&whole) { 1 } else { 2 }, n.len(), l.place);
        if hits.get(&n).is_none_or(|h| rank < h.0) {
            hits.insert(n, (rank, give(l)));
        }
    });
    let mut l: Vec<_> = hits.into_values().collect();
    l.sort_by(|a, b| a.0.cmp(&b.0));
    l.into_iter().take(12).map(|h| h.1).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_box_of_an_old_game() {
        let ask = |t: &str, at: &str| Ask { t: t.into(), at: at.into() };
        let a = art(&[ask("Silent Hill", ""), ask("The Legend of Zelda: Majora's Mask", "nin"), ask("Silent Hill 4: The Room", ""), ask("A game nobody made", ""), ask("Silent Hill: Shattered Memories", "nin")]);
        let of = |i: usize| a[i].as_ref().unwrap();
        assert_eq!((of(0).on, of(0).tall.ends_with("Named_Boxarts/Silent%20Hill%20%28USA%29.png")), ("PlayStation", true));
        assert!(of(1).tall.contains("Nintendo_64"), "{:?}", of(1));
        assert!(!of(2).shot.is_empty());
        assert_eq!(a[3], None);
        assert_eq!(of(4).on, "Wii");
    }

    #[test]
    fn searches_old_games() {
        let l = search("silent hill");
        assert_eq!(l[0].name, "Silent Hill");
        assert!(l.iter().any(|o| o.name == "Silent Hill 4: The Room"));
        assert_eq!(l.iter().filter(|o| o.name == "Silent Hill: Shattered Memories").count(), 1);
        assert!(l.iter().all(|o| o.tall.starts_with("https://") && !o.tall.contains([' ', '(', '\''])));
    }
}

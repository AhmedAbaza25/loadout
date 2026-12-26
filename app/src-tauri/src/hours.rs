//! Play time that a game writes into its own save. There is no common way of doing it, so this reads the ways that are known:
//! plain JSON, XML and settings files, Unreal's save files, Bethesda's file names, and Hollow Knight's locked JSON.
//! Files are only read. What cannot be read, or gives a time that cannot be true, gives nothing.

use crate::found::list;
use aes::cipher::{BlockDecrypt, KeyInit};
use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

const MOST: u64 = 24 << 20;
const FILES: usize = 400;

#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
pub struct Hours {
    pub h: f64,
    /// The file says which unit it counts in.
    pub sure: bool,
}

/// Seconds in one step of the unit that a name gives away. `None` when the name says nothing.
fn unit(name: &str) -> Option<f64> {
    let name = own_name(name);
    let n = name.to_lowercase();
    let has = |a: &[&str]| a.iter().any(|x| n.contains(x));
    Some(if has(&["milli", "_ms", "inms"]) || name.ends_with("Ms") || name.ends_with("MS") {
        0.001
    } else if has(&["sec"]) {
        1.0
    } else if has(&["minute", "mins"]) || n.ends_with("min") {
        60.0
    } else if has(&["hour"]) {
        3600.0
    } else {
        return None;
    })
}

/// Unreal adds a number and a code to the names inside a Blueprint: `PlayTime_5_3F2A…`.
fn own_name(name: &str) -> &str {
    let code = name.rsplit_once('_').filter(|(_, c)| c.len() == 32 && c.bytes().all(|b| b.is_ascii_hexdigit()));
    code.and_then(|(n, _)| n.rsplit_once('_')).filter(|(_, d)| d.bytes().all(|b| b.is_ascii_digit())).map_or(name, |(n, _)| n)
}

/// Names that games give to the time spent in them, as letters only.
fn is_time(name: &str) -> bool {
    let n: String = own_name(name).chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect();
    // when it was last played, a record, or a clock that is only shown
    if n.len() > 34 || ["last", "date", "stamp", "best", "record", "since", "fastest", "display", "timeline", "limit", "average", "longest"].iter().any(|x| n.contains(x)) {
        return false;
    }
    const SAYS: [&str; 17] = [
        "playtime", "timeplayed", "playedtime", "playthroughtime", "secondsplayed", "minutesplayed", "hoursplayed", "millisecondsplayed", "timespentplaying", "timeingame", "gameplaytime", "playduration", "playseconds", "playedseconds",
        "playminutes", "elapsedplay", "playingtime",
    ];
    SAYS.iter().any(|k| n.contains(k))
}

/// `12:34:56`, `1.02:03:04.5` (a day first) or a plain number.
fn value(t: &str) -> Option<(f64, bool)> {
    let t = t.trim().trim_matches('"');
    if t.contains(':') {
        let (days, t) = match t.split_once('.') {
            Some((d, r)) if r.contains(':') => (d.parse::<f64>().ok()?, r),
            _ => (0.0, t),
        };
        let p: Vec<f64> = t.split(':').map(|x| x.parse::<f64>().ok()).collect::<Option<_>>()?;
        return (p.len() == 3).then(|| (days * 86_400.0 + p[0] * 3600.0 + p[1] * 60.0 + p[2], true));
    }
    Some((t.parse::<f64>().ok().filter(|v| v.is_finite() && *v > 0.0)?, false))
}

/// Seconds, and whether the unit is known. Without a unit in the name it is taken as seconds, which most games use.
fn seconds(name: &str, text: &str) -> Option<(f64, bool)> {
    let (v, exact) = value(text)?;
    if exact {
        return Some((v, true));
    }
    Some(unit(name).map_or((v, false), |u| (v * u, true)))
}

fn in_json(v: &Value, deep: u8, out: &mut Vec<(f64, bool)>) {
    match v {
        Value::Object(o) if deep < 9 => {
            for (k, x) in o {
                if k == "minecraft:play_time" || k == "minecraft:play_one_minute" {
                    out.extend(x.as_f64().map(|t| (t / 20.0, true)));
                } else if k == "_framesOnSave" {
                    // RPG Maker counts sixty pictures a second
                    out.extend(x.as_f64().map(|t| (t / 60.0, true)));
                } else if is_time(k) {
                    // Easy Save writes the value one level down, beside its type
                    let x = x.get("value").unwrap_or(x);
                    let t = x.as_str().map(String::from).or_else(|| x.is_number().then(|| x.to_string()));
                    out.extend(t.and_then(|t| seconds(k, &t)));
                }
                in_json(x, deep + 1, out);
            }
        }
        Value::Array(a) if deep < 9 => a.iter().take(500).for_each(|x| in_json(x, deep + 1, out)),
        _ => {}
    }
}

/// `<millisecondsPlayed>123</millisecondsPlayed>`, `playTime="123"` and `PlayTime=123`.
fn in_text(t: &str, celeste: bool) -> Vec<(f64, bool)> {
    let mut out = Vec::new();
    if celeste {
        // the save keeps .NET ticks in its first <Time>
        out.extend(t.split_once("<Time>").and_then(|(_, r)| r.split('<').next()?.parse::<f64>().ok()).map(|v| (v / 1e7, true)));
        return out;
    }
    let b = t.as_bytes();
    let word = |c: u8| c.is_ascii_alphanumeric() || c == b'_';
    let mut i = 0;
    while i < b.len() {
        if !word(b[i]) {
            i += 1;
            continue;
        }
        let from = i;
        while i < b.len() && word(b[i]) {
            i += 1;
        }
        let name = &t[from..i];
        if name.len() < 8 || name.len() > 40 || !is_time(name) || from > 0 && b[from - 1] == b'/' {
            continue;
        }
        let rest = t[i..].trim_start_matches(['"', ' ', '\t']);
        let Some(rest) = rest.strip_prefix(['>', '=', ':']) else { continue };
        let v: String = rest.trim_start_matches([' ', '"', '\t']).chars().take_while(|c| c.is_ascii_digit() || matches!(c, '.' | ':')).take(30).collect();
        out.extend(seconds(name, &v));
    }
    out
}

/// A Unity game that saves with .NET's own writer: the names of a class, their types, then the values in the same order.
/// It is followed only as far as the simple values go.
fn in_net(b: &[u8]) -> Vec<(f64, bool)> {
    struct At<'a>(&'a [u8], usize);
    impl<'a> At<'a> {
        fn take(&mut self, n: usize) -> Option<&'a [u8]> {
            let s = self.0.get(self.1..self.1.checked_add(n)?)?;
            self.1 += n;
            Some(s)
        }
        fn byte(&mut self) -> Option<u8> {
            self.take(1).map(|b| b[0])
        }
        fn int(&mut self) -> Option<i32> {
            self.take(4).map(|b| i32::from_le_bytes(b.try_into().unwrap()))
        }
        fn text(&mut self) -> Option<String> {
            let (mut n, mut by) = (0usize, 0);
            loop {
                let c = self.byte()?;
                n |= ((c & 127) as usize) << by;
                by += 7;
                if c < 128 {
                    break;
                }
                if by > 28 {
                    return None;
                }
            }
            self.take(n).map(|s| String::from_utf8_lossy(s).into())
        }
    }
    fn class(r: &mut At, system: bool, out: &mut Vec<(f64, bool)>) -> Option<()> {
        r.int()?;
        r.text()?;
        let n = usize::try_from(r.int()?).ok().filter(|n| *n < 2000)?;
        let names = (0..n).map(|_| r.text()).collect::<Option<Vec<_>>>()?;
        let kinds = r.take(n)?.to_vec();
        let mut simple = Vec::new();
        for k in &kinds {
            simple.push(match k {
                0 | 7 => r.byte()?,
                3 => { r.text()?; 0 }
                4 => { r.text()?; r.int()?; 0 }
                _ => 0,
            });
        }
        if !system {
            r.int()?;
        }
        for i in 0..n {
            if kinds[i] != 0 {
                // a text, nothing, or the number of an object that comes later. Anything else ends it
                match r.byte()? {
                    6 => { r.int()?; r.text()?; }
                    9 => { r.int()?; }
                    10 => {}
                    _ => return None,
                }
                continue;
            }
            let v = match simple[i] {
                1 | 2 | 10 => { r.byte()?; continue }
                7 => i16::from_le_bytes(r.take(2)?.try_into().ok()?) as f64,
                14 => u16::from_le_bytes(r.take(2)?.try_into().ok()?) as f64,
                8 => r.int()? as f64,
                15 => r.int()? as u32 as f64,
                11 => f32::from_le_bytes(r.take(4)?.try_into().ok()?) as f64,
                6 => f64::from_le_bytes(r.take(8)?.try_into().ok()?),
                9 | 16 => i64::from_le_bytes(r.take(8)?.try_into().ok()?) as f64,
                12 => {
                    let t = i64::from_le_bytes(r.take(8)?.try_into().ok()?) as f64 / 1e7;
                    if is_time(&names[i]) && t > 0.0 {
                        out.push((t, true));
                    }
                    continue;
                }
                13 => { r.take(8)?; continue }
                5 => { r.text()?; continue }
                _ => return None,
            };
            // a property keeps its value under <PlayTime>k__BackingField
            let name = names[i].trim_start_matches('<').split('>').next().unwrap_or("");
            if is_time(name) && v.is_finite() && v > 0.0 {
                out.push(unit(name).map_or((v, false), |u| (v * u, true)));
            }
        }
        Some(())
    }
    let mut out = Vec::new();
    let mut r = At(b, 17);
    while let Some(k) = r.byte() {
        let on = match k {
            12 => r.int().and_then(|_| r.text()).map(|_| ()),
            4 => class(&mut r, true, &mut out),
            5 => class(&mut r, false, &mut out),
            6 => r.int().and_then(|_| r.text()).map(|_| ()),
            10 => Some(()),
            _ => None,
        };
        if on.is_none() {
            break;
        }
    }
    out
}

/// ELDEN RING keeps a list of its ten characters near the end of the file: which ones are used, and seconds played.
fn elden(p: &Path) -> Option<f64> {
    use std::io::{Read, Seek, SeekFrom};
    const USED: u64 = 0x1901D04;
    const EACH: usize = 0x24C;
    let mut f = std::fs::File::open(p).ok()?;
    let mut b = vec![0; 10 + EACH * 10];
    let mut head = [0; 4];
    f.read_exact(&mut head).ok().filter(|_| &head == b"BND4")?;
    f.seek(SeekFrom::Start(USED)).ok()?;
    f.read_exact(&mut b).ok()?;
    let mut all = 0.0;
    for i in 0..10 {
        let c = &b[10 + i * EACH..];
        let int = |at: usize| u32::from_le_bytes(c[at..at + 4].try_into().unwrap());
        match b[i] {
            0 => continue,
            1 if (1..=713).contains(&int(0x22)) => all += int(0x26) as f64,
            _ => return None,
        }
    }
    (all > 0.0).then_some(all)
}

/// RPG Maker MV packs its JSON with LZString, written as Base64.
fn lz(t: &str) -> Option<String> {
    let bits: Vec<u8> = t.bytes().filter(|c| *c != b'=').map(|c| match c {
        b'A'..=b'Z' => Some(c - b'A'), b'a'..=b'z' => Some(c - b'a' + 26), b'0'..=b'9' => Some(c - b'0' + 52), b'+' => Some(62), b'/' => Some(63), _ => None,
    }).collect::<Option<_>>()?;
    let mut at = 0usize;
    let mut read = |n: u32| -> Option<u32> {
        let mut v = 0;
        for i in 0..n {
            let b = *bits.get(at / 6)?;
            v |= ((b >> (5 - at % 6) & 1) as u32) << i;
            at += 1;
        }
        Some(v)
    };
    let mut book: Vec<Vec<u16>> = vec![vec![]; 3];
    let first = match read(2)? { 0 => read(8)?, 1 => read(16)?, _ => return None } as u16;
    book.push(vec![first]);
    let (mut w, mut out) = (vec![first], vec![first]);
    let (mut wide, mut room) = (3u32, 4u32);
    loop {
        let mut c = read(wide)?;
        if c < 2 {
            let x = read(if c == 0 { 8 } else { 16 })? as u16;
            book.push(vec![x]);
            c = book.len() as u32 - 1;
            room -= 1;
        } else if c == 2 {
            return String::from_utf16(&out).ok();
        }
        if room == 0 {
            room = 1 << wide;
            wide += 1;
        }
        let e = if let Some(e) = book.get(c as usize) { e.clone() } else if c as usize == book.len() { [&w[..], &w[..1]].concat() } else { return None };
        out.extend(&e);
        if out.len() as u64 > MOST {
            return None;
        }
        w.push(e[0]);
        book.push(w);
        room -= 1;
        w = e;
        if room == 0 {
            room = 1 << wide;
            wide += 1;
        }
    }
}

/// Takes one wrapping off: gzip, zlib, Base64, or LZString.
fn open(b: &[u8]) -> Option<Vec<u8>> {
    use std::io::Read;
    let mut t = Vec::new();
    if b.starts_with(&[0x1f, 0x8b]) {
        return flate2::read::GzDecoder::new(b).take(MOST).read_to_end(&mut t).ok().map(|_| t);
    }
    if b.len() > 2 && b[0] == 0x78 && matches!(b[1], 0x01 | 0x5e | 0x9c | 0xda) {
        return flate2::read::ZlibDecoder::new(b).take(MOST).read_to_end(&mut t).ok().map(|_| t);
    }
    let s = std::str::from_utf8(b).ok()?.trim();
    // RPG Maker MZ writes each packed byte as a letter
    if s.starts_with('x') && s.chars().any(|c| c as u32 > 127) {
        let raw: Vec<u8> = s.chars().map(|c| u8::try_from(c as u32).ok()).collect::<Option<_>>()?;
        return (raw.get(1) != Some(&b'x')).then(|| open(&raw)).flatten();
    }
    if s.len() < 40 || !s.bytes().all(|c| c.is_ascii_alphanumeric() || matches!(c, b'+' | b'/' | b'=' | b'\r' | b'\n')) {
        return None;
    }
    let d = crate::epic::base64(s.as_bytes());
    if d.starts_with(&[0x1f, 0x8b]) || d.starts_with(&[0x78]) || d.starts_with(&[0, 1, 0, 0, 0]) || std::str::from_utf8(&d).is_ok_and(|x| x.trim_start().starts_with(['{', '[', '<'])) {
        return Some(d);
    }
    lz(s).filter(|x| x.trim_start().starts_with(['{', '['])).map(String::into_bytes)
}

/// The same bytes with every wrapping off.
pub fn plain(mut b: Vec<u8>) -> Vec<u8> {
    for _ in 0..3 {
        match open(&b) {
            Some(x) => b = x,
            None => break,
        }
    }
    b
}

/// One value that a game keeps by name outside of any file, such as Unity's preferences in the registry.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn named(name: &str, v: f64) -> Option<(f64, bool)> {
    (is_time(name) && v.is_finite() && v > 0.0).then(|| unit(name).map_or((v, false), |u| (v * u, true)))
}

/// Unreal's own save file: a property's name, its type, its length, then the value.
fn in_unreal(b: &[u8]) -> Vec<(f64, bool)> {
    let int = |at: usize| Some(i32::from_le_bytes(b.get(at..at + 4)?.try_into().ok()?));
    let word = |at: usize| -> Option<(String, usize)> {
        let n = usize::try_from(int(at)?).ok().filter(|n| (2..200).contains(n))?;
        let s = b.get(at + 4..at + 4 + n - 1)?;
        (b.get(at + 3 + n) == Some(&0) && s.iter().all(|c| (32..127).contains(c))).then(|| (String::from_utf8_lossy(s).into(), at + 4 + n))
    };
    let mut out = Vec::new();
    let mut i = 4;
    while i + 12 < b.len() {
        let Some((name, at)) = word(i) else {
            i += 1;
            continue;
        };
        i = at;
        if !is_time(&name) {
            continue;
        }
        let Some((kind, at)) = word(at) else { continue };
        let at = at + 8; // how long the value is
        let read = |at: usize, n: usize| b.get(at..at + n);
        let v = match kind.as_str() {
            "FloatProperty" => read(at + 1, 4).map(|x| f32::from_le_bytes(x.try_into().unwrap()) as f64),
            "DoubleProperty" => read(at + 1, 8).map(|x| f64::from_le_bytes(x.try_into().unwrap())),
            "IntProperty" => read(at + 1, 4).map(|x| i32::from_le_bytes(x.try_into().unwrap()) as f64),
            "Int64Property" => read(at + 1, 8).map(|x| i64::from_le_bytes(x.try_into().unwrap()) as f64),
            "StructProperty" => {
                if let Some((_, at)) = word(at).filter(|w| w.0 == "Timespan") {
                    out.extend(read(at + 17, 8).map(|x| (i64::from_le_bytes(x.try_into().unwrap()) as f64 / 1e7, true)));
                }
                None
            }
            _ => None,
        };
        out.extend(v.filter(|v| v.is_finite() && *v > 0.0).map(|v| unit(&name).map_or((v, false), |u| (v * u, true))));
    }
    out
}

/// `Save12_1A2B3C4D_0_4E616D65_Tamriel_012345_20240101120000_20_1.ess`: hours, minutes and seconds before the date.
fn in_name(n: &str) -> Option<(f64, bool)> {
    let p: Vec<&str> = n.rsplit_once('.').filter(|x| matches!(x.1, "ess" | "fos" | "sfs"))?.0.split('_').collect();
    let i = p.iter().position(|x| x.len() == 14 && x.bytes().all(|c| c.is_ascii_digit()))?;
    let t = p.get(i.checked_sub(1)?).filter(|t| t.len() >= 6 && t.bytes().all(|c| c.is_ascii_digit()))?;
    let (hm, s) = t.split_at(t.len() - 2);
    let (h, m) = hm.split_at(hm.len() - 2);
    Some((h.parse::<f64>().ok()? * 3600.0 + m.parse::<f64>().ok()? * 60.0 + s.parse::<f64>().ok()?, true))
}

/// Hollow Knight and Silksong lock their JSON with one key that is the same for everyone.
fn knight(b: &[u8]) -> Option<Value> {
    let from = 25;
    let text: Vec<u8> = b.get(from..)?.iter().copied().skip_while(|c| !c.is_ascii_alphanumeric()).take_while(|c| c.is_ascii_alphanumeric() || matches!(c, b'+' | b'/' | b'=')).collect();
    let mut data = crate::epic::base64(&text);
    if data.is_empty() || data.len() % 16 != 0 {
        return None;
    }
    let key = aes::Aes256::new_from_slice(b"UKu52ePUBwetZ9wNX88o54dnfKRu0T1l").ok()?;
    data.chunks_exact_mut(16).for_each(|c| key.decrypt_block(c.into()));
    let pad = *data.last()? as usize;
    data.truncate(data.len().checked_sub(pad.min(16))?);
    serde_json::from_slice(&data).ok()
}

/// All the times one file gives, in seconds.
fn file(p: &Path) -> Vec<(f64, bool)> {
    let name = p.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
    if let Some(t) = in_name(&name) {
        return vec![t];
    }
    if name.starts_with("er0000.") {
        return elden(p).map(|t| (t, true)).into_iter().collect();
    }
    let skip = [".png", ".jpg", ".jpeg", ".webp", ".bmp", ".dds", ".log", ".dmp", ".mp4", ".exe", ".dll", ".bak", ".old", ".backup", ".zip", ".ogg", ".wav"];
    if skip.iter().any(|e| name.ends_with(e)) || name.ends_with("_old") || p.metadata().map_or(true, |m| m.len() > MOST || m.len() < 8) {
        return vec![];
    }
    let Ok(b) = std::fs::read(p) else { return vec![] };
    if b.starts_with(b"GVAS") {
        return in_unreal(&b);
    }
    if name.starts_with("user") && name.ends_with(".dat") && b.starts_with(&[0, 1, 0, 0, 0]) {
        let mut out = Vec::new();
        if let Some(v) = knight(&b) {
            // the game counts seconds
            out.extend(v["playerData"]["playTime"].as_f64().map(|t| (t, true)));
        }
        return out;
    }
    let b = plain(b);
    if b.starts_with(&[0, 1, 0, 0, 0, 0xff, 0xff, 0xff, 0xff]) {
        return in_net(&b);
    }
    let Ok(t) = std::str::from_utf8(&b) else { return vec![] };
    let t = t.trim_start_matches('\u{feff}').trim_start();
    if t.starts_with(['{', '[']) {
        if let Ok(v) = serde_json::from_str(t) {
            let mut out = Vec::new();
            in_json(&v, 0, &mut out);
            return out;
        }
    }
    in_text(t, name.ends_with(".celeste"))
}

/// What the newest files of a save look like: name, size and first bytes. It goes into the report that the owner makes, so that a
/// save whose time is not read can be learnt. Nothing of what the save holds is in it.
pub fn looks(dir: &Path) -> Vec<String> {
    let mut l: Vec<_> = list(dir).into_iter().flat_map(|p| if p.is_dir() { list(&p) } else { vec![p] }).filter(|p| p.is_file()).filter_map(|p| Some((p.metadata().ok()?.modified().ok()?, p))).collect();
    l.sort_by(|a, b| b.0.cmp(&a.0));
    l.into_iter().take(4).map(|(_, p)| {
        use std::io::Read;
        let mut b = Vec::new();
        let _ = std::fs::File::open(&p).map(|f| f.take(12).read_to_end(&mut b));
        format!("{} {} {}", p.file_name().unwrap_or_default().to_string_lossy(), p.metadata().map_or(0, |m| m.len()), b.iter().map(|x| format!("{x:02x}")).collect::<String>())
    }).collect()
}

/// The files of one save: `slot1.sav` and `slot2.sav` are two playthroughs, `slot1.sav` in two folders is one and its copy.
fn slot(p: &Path) -> String {
    p.file_name().unwrap_or_default().to_string_lossy().to_lowercase()
}

/// The time played by what is in these saves. `first` and `last` are when they were made and last written, in Unix seconds:
/// nobody plays longer than that.
pub fn read(roots: &[PathBuf], first: u64, last: u64) -> Option<Hours> {
    let mut files = Vec::new();
    let mut todo: Vec<(PathBuf, u8)> = roots.iter().map(|r| (r.clone(), 0)).collect();
    while let Some((p, deep)) = todo.pop() {
        let Ok(m) = p.symlink_metadata() else { continue };
        let n = p.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
        if m.is_dir() {
            if deep < 5 && !n.contains("backup") && !n.contains("cache") && !n.contains("screenshot") {
                todo.extend(list(&p).into_iter().map(|c| (c, deep + 1)));
            }
        } else if m.is_file() {
            files.push((m.modified().ok(), p));
        }
        if files.len() > 5000 {
            break;
        }
    }
    files.sort_by(|a, b| b.0.cmp(&a.0));
    let bethesda = files.iter().any(|f| in_name(&slot(&f.1)).is_some());
    let mut by: HashMap<String, (f64, bool)> = HashMap::new();
    for (_, p) in files.iter().take(FILES) {
        // several numbers in one file are the parts of one total, so the largest is the total
        let Some(t) = file(p).into_iter().max_by(|a, b| a.0.total_cmp(&b.0)) else { continue };
        // Stardew Valley and others write one folder for each playthrough, with the same names or the folder's own name in it
        let key = if bethesda { "all".into() } else { slot(p) };
        let key = if key == "savegameinfo" { format!("{key}{}", p.parent()?.display()) } else { key };
        let o = by.entry(key).or_insert(t);
        if t.0 > o.0 {
            *o = t;
        }
    }
    if by.keys().any(|k| k.starts_with("savegameinfo")) {
        by.retain(|k, _| k.starts_with("savegameinfo"));
    }
    // user1, user2, save_3: numbered files are playthroughs of their own. Anything else is the same game said twice
    let bare = |k: &str| k.chars().filter(|c| !c.is_ascii_digit()).collect::<String>();
    let mut sets: HashMap<String, Vec<(f64, bool)>> = HashMap::new();
    let few = by.len() <= 12;
    for (k, v) in &by {
        let k = if k.starts_with("savegameinfo") { "savegameinfo".into() } else { bare(k) };
        sets.entry(k).or_default().push(*v);
    }
    let sum = |a: &Vec<(f64, bool)>| {
        let sure = a.iter().all(|x| x.1);
        // autosaves of one playthrough grow by a little each time, and are not added up
        let mut t: Vec<f64> = a.iter().map(|x| x.0).collect();
        t.sort_by(f64::total_cmp);
        let most = *t.last().unwrap_or(&0.0);
        let own = few && a.len() <= 4;
        (if own { t.iter().sum() } else { most }, sure && (own || a.len() == 1))
    };
    let (s, sure) = sets.values().map(sum).max_by(|a, b| a.0.total_cmp(&b.0))?;
    let span = last.saturating_sub(first) as f64 + 6.0 * 3600.0;
    let s = if sure { s } else if s > span && s / 1000.0 >= 60.0 && s / 1000.0 <= span { s / 1000.0 } else { s };
    // a copied save has new dates, so only a time that no one could have played is refused when the unit is known
    let most = if sure { 20_000.0 * 3600.0 } else { span };
    (s >= 60.0 && s <= most).then(|| Hours { h: (s / 36.0).round() / 100.0, sure })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;
    use aes::cipher::BlockEncrypt;

    const DAY: u64 = 86_400;
    fn of(t: &Tmp) -> Option<Hours> {
        read(&[t.0.clone()], 1_700_000_000, 1_700_000_000 + 30 * DAY)
    }
    fn is(h: f64, sure: bool) -> Option<Hours> {
        Some(Hours { h, sure })
    }

    #[test]
    fn plain_files() {
        let t = Tmp::new("h-stardew");
        t.put("Farm_1/SaveGameInfo", "<?xml version=\"1.0\"?><Farmer><name>A</name><millisecondsPlayed>7200000</millisecondsPlayed></Farmer>");
        t.put("Farm_1/SaveGameInfo_old", "<Farmer><millisecondsPlayed>7100000</millisecondsPlayed></Farmer>");
        t.put("Farm_1/Farm_1", "<SaveGame><player><millisecondsPlayed>7200000</millisecondsPlayed></player></SaveGame>");
        t.put("Farm_2/SaveGameInfo", "<Farmer><millisecondsPlayed>3600000</millisecondsPlayed></Farmer>");
        assert_eq!(of(&t), is(3.0, true));

        let t = Tmp::new("h-celeste");
        t.put("0.celeste", "<SaveData><Time>36000000000</Time><Areas><TimePlayed>99999999</TimePlayed></Areas></SaveData>");
        t.put("1.celeste", "<SaveData><Time>18000000000</Time></SaveData>");
        t.put("settings.celeste", "<Settings></Settings>");
        assert_eq!(of(&t), is(1.5, true));

        let t = Tmp::new("h-json");
        t.put("slot.json", r#"{"meta":{"playTime":"02:30:00","level":4}}"#);
        assert_eq!(of(&t), is(2.5, true));
        let t = Tmp::new("h-ini");
        t.put("save.ini", "[Game]\nTotalPlayTime=5400.5\nName=x");
        assert_eq!(of(&t), is(1.5, false));
        let t = Tmp::new("h-mc");
        t.put("w/stats/a.json", r#"{"stats":{"minecraft:custom":{"minecraft:play_time":144000}}}"#);
        assert_eq!(of(&t), is(2.0, true));
    }

    #[test]
    fn a_time_that_cannot_be_true_is_left_out() {
        let t = Tmp::new("h-odd");
        t.put("a.json", r#"{"playTime": 99999999999}"#);
        assert_eq!(of(&t), None);
        let t = Tmp::new("h-none");
        t.put("a.json", r#"{"gold": 5, "displayTimer": 400, "playerTimeline": 9000}"#);
        assert_eq!(of(&t), None);
        // thousandths without saying so
        let t = Tmp::new("h-ms");
        t.put("a.json", r#"{"playTime": 36000000}"#);
        assert_eq!(of(&t), is(10.0, false));
    }

    #[test]
    fn unreal_bethesda_and_the_knight() {
        let s = |t: &str| [&(t.len() as i32 + 1).to_le_bytes()[..], t.as_bytes(), &[0]].concat();
        let t = Tmp::new("h-ue");
        let b = [b"GVAS\x02\0\0\0".to_vec(), s("Level"), s("IntProperty"), 4i64.to_le_bytes().to_vec(), vec![0], 7i32.to_le_bytes().to_vec(), s("PlayTimeSeconds"), s("FloatProperty"), 4i64.to_le_bytes().to_vec(), vec![0], 9000f32.to_le_bytes().to_vec(), s("None")].concat();
        std::fs::write(t.0.join("Save0.sav"), &b).unwrap();
        assert_eq!(of(&t), is(2.5, true));
        let b = [b"GVAS\x02\0\0\0".to_vec(), s("TotalPlayTime"), s("StructProperty"), 8i64.to_le_bytes().to_vec(), s("Timespan"), vec![0; 17], 72_000_000_000i64.to_le_bytes().to_vec()].concat();
        std::fs::write(t.0.join("Save0.sav"), &b).unwrap();
        assert_eq!(of(&t), is(2.0, true));

        let t = Tmp::new("h-tes");
        t.put("Save1_AB_0_41_Tamriel_000130_20240101120000_1_1.ess", "x");
        t.put("Save2_AB_0_41_Tamriel_1203000_20240301120000_9_1.ess", "x");
        assert_eq!(of(&t), is(120.5, true));

        let t = Tmp::new("h-hk");
        let mut j = br#"{"playerData":{"playTime":45000.5,"geo":10}}"#.to_vec();
        let pad = 16 - j.len() % 16;
        j.extend(vec![pad as u8; pad]);
        let key = aes::Aes256::new_from_slice(b"UKu52ePUBwetZ9wNX88o54dnfKRu0T1l").unwrap();
        j.chunks_exact_mut(16).for_each(|c| key.encrypt_block(c.into()));
        const A: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let mut e: Vec<u8> = j.chunks(3).flat_map(|c| { let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32; (0..4).map(move |i| if i <= c.len() { A[(n >> (18 - 6 * i) & 63) as usize] } else { b'=' }) }).collect();
        let mut b = vec![0, 1, 0, 0, 0, 0xff, 0xff, 0xff, 0xff, 1, 0, 0, 0, 0, 0, 0, 0, 6, 1, 0, 0, 0, 0x40, 0x01, 0x80];
        b.append(&mut e);
        b.push(11);
        std::fs::write(t.0.join("user1.dat"), &b).unwrap();
        t.put("user1_1.5.78.dat", "old");
        assert_eq!(of(&t), is(12.5, true));
    }

    #[test]
    fn packed_and_unity_saves() {
        use std::io::Write;
        let z = |s: &str| { let mut e = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::default()); e.write_all(s.as_bytes()).unwrap(); e.finish().unwrap() };
        // RPG Maker MZ
        let t = Tmp::new("h-mz");
        t.put("file1.rmmzsave", z(r#"{"system":{"@":"Game_System","_framesOnSave":432000}}"#).iter().map(|b| *b as char).collect::<String>());
        assert_eq!(of(&t), is(2.0, true));
        // RPG Maker MV: the same through LZString
        let t = Tmp::new("h-mv");
        t.put("file1.rpgsave", "N4IgzgnmAuCmC2IBcoACyQHECG9YH0BlKORAGhHwDMAnXWMAeQDtDsA3WZAFgGYAmAAzCAvhWb0wyANogAghJAUAQgHslIQMxggETBA5GCBRMA0LsGtSAC6FAB4yA7GQCM3MvwcuAHGV4BWMt35+AJxk3gBsZKG8ZLaC5iJAA===");
        assert_eq!(of(&t), is(2.0, true));
        // Easy Save
        let t = Tmp::new("h-es3");
        t.put("SaveFile.es3", r#"{"TotalPlayTime":{"__type":"float","value":18000.5},"gold":{"__type":"int","value":7}}"#);
        assert_eq!(of(&t), is(5.0, false));
        // .NET's writer: a text, a number and the time
        let s = |t: &str| [&[t.len() as u8][..], t.as_bytes()].concat();
        let b = [vec![0, 1, 0, 0, 0, 0xff, 0xff, 0xff, 0xff, 1, 0, 0, 0, 0, 0, 0, 0], vec![12, 2, 0, 0, 0], s("Assembly-CSharp"), vec![5, 1, 0, 0, 0], s("SaveData"), 3i32.to_le_bytes().to_vec(), s("name"), s("gold"), s("playTimeSeconds"), vec![1, 0, 0, 8, 11], 2i32.to_le_bytes().to_vec(), vec![6, 3, 0, 0, 0], s("Ana"), 9i32.to_le_bytes().to_vec(), 7200f32.to_le_bytes().to_vec(), vec![11]].concat();
        let t = Tmp::new("h-net");
        t.put("save.dat", &b);
        assert_eq!(of(&t), is(2.0, true));
        // a Blueprint's name, and names that are not a play time
        assert!(is_time("PlayTime_5_3F2A00000000000000000000000000AB") && !is_time("LastPlayedTime") && !is_time("displayTime") && is_time("TimeInGame"));
    }

    #[test]
    fn many_autosaves_are_one_playthrough() {
        let t = Tmp::new("h-auto");
        for i in 0..20 {
            t.put(&format!("auto{i}/meta.json"), &format!(r#"{{"playTimeSeconds": {}}}"#, 3600 + i * 60));
            t.put(&format!("save{i}.json"), &format!(r#"{{"playTimeSeconds": {}}}"#, 3600 + i * 60));
        }
        assert_eq!(of(&t).map(|h| h.h), Some(1.32));
    }
}

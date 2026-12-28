//! A list of about 50,000 PC games: their names, their folder names, Steam's number, and where each one keeps its saves.
//! It is the manifest of the Ludusavi project, made from PCGamingWiki (its text is under CC BY-NC-SA 3.0). The app fetches
//! it once a month, keeps only what it uses, and reads the PC's own save folders with it. A save is never changed.

use crate::found::list;
use serde::{Deserialize, Serialize};
use std::borrow::Cow;
use std::cell::OnceCell;
use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const FROM: &str = "https://raw.githubusercontent.com/mtkennerly/ludusavi-manifest/master/data/manifest.yaml";
const MONTH: Duration = Duration::from_secs(30 * 86_400);
/// The first line of the kept file. A new number makes an older file be made again.
const HEAD: &str = "loadout games 1";

#[derive(Debug, Default, Clone, PartialEq)]
pub struct Entry {
    pub name: String,
    pub steam: u32,
    /// Names of the folder it is installed in.
    pub dirs: Vec<String>,
    /// Where its saves are, on this system, with `<places>` still in them.
    pub saves: Vec<String>,
}

/// A name as plain words, so that small differences in writing do not matter.
pub fn words(s: &str) -> Vec<String> {
    let s: String = s.to_lowercase().chars().filter(|c| !matches!(c, '\'' | '’' | '™' | '®')).map(|c| match c {
        'á' | 'à' | 'â' | 'ä' | 'ã' | 'å' => 'a', 'é' | 'è' | 'ê' | 'ë' => 'e', 'í' | 'ì' | 'î' | 'ï' => 'i', 'ó' | 'ò' | 'ô' | 'ö' | 'õ' | 'ō' => 'o', 'ú' | 'ù' | 'û' | 'ü' | 'ū' => 'u', 'ñ' => 'n', 'ç' => 'c',
        c if c.is_alphanumeric() => c,
        _ => ' ',
    }).collect();
    s.split_whitespace().map(String::from).collect()
}

fn unquote(s: &str) -> String {
    let s = s.trim();
    if let Some(q) = s.strip_prefix('"').and_then(|s| s.strip_suffix('"')) {
        serde_json::from_str(&format!("\"{q}\"")).unwrap_or_else(|_| q.to_string())
    } else if let Some(q) = s.strip_prefix('\'').and_then(|s| s.strip_suffix('\'')) {
        q.replace("''", "'")
    } else {
        s.to_string()
    }
}

/// The manifest is YAML, always written the same way, two spaces a level. Only four of its parts are read.
fn parse(yaml: &str) -> Vec<Entry> {
    // Linux plays Windows games too, and their saves are inside Wine's folders under the same names
    const OS: &[&str] = if cfg!(windows) { &["windows"] } else { &["linux", "windows"] };
    #[derive(Default)]
    struct File {
        path: String,
        save: bool,
        systems: Vec<String>,
        /// A condition that names no system fits every one.
        any: bool,
        conditions: bool,
    }
    fn close(e: &mut Entry, f: &mut File) {
        let f = std::mem::take(f);
        if f.save && (!f.conditions || f.any || f.systems.iter().any(|s| OS.contains(&s.as_str()))) {
            e.saves.push(f.path);
        }
    }
    let (mut out, mut e, mut f, mut part, mut inner) = (Vec::new(), Entry::default(), File::default(), String::new(), String::new());
    for l in yaml.lines() {
        let t = l.trim_start();
        let deep = l.len() - t.len();
        if t.is_empty() || t.starts_with('#') || l.starts_with("---") {
            continue;
        }
        let key = |t: &str| t.strip_suffix(": {}").or_else(|| t.strip_suffix(':')).map(unquote);
        match (deep, part.as_str()) {
            (0, _) => {
                close(&mut e, &mut f);
                if !e.name.is_empty() {
                    out.push(std::mem::take(&mut e));
                }
                e = Entry { name: key(t).unwrap_or_default(), ..Default::default() };
                part.clear();
            }
            (2, _) => {
                close(&mut e, &mut f);
                part = t.trim_end_matches(':').to_string();
            }
            (4, "files") => {
                close(&mut e, &mut f);
                f.path = key(t).unwrap_or_default();
            }
            (6, "files") => inner = t.trim_end_matches(':').to_string(),
            (_, "files") if inner == "tags" => f.save |= t == "- save",
            (_, "files") if inner == "when" => {
                if let Some(first) = t.strip_prefix("- ") {
                    f.conditions = true;
                    f.any |= !first.starts_with("os:");
                }
                if let Some(os) = t.trim_start_matches("- ").strip_prefix("os:") {
                    f.any = false;
                    f.systems.push(os.trim().to_string());
                }
            }
            (4, "installDir") => e.dirs.extend(key(t)),
            (4, "steam") => {
                if let Some(n) = t.strip_prefix("id:") {
                    e.steam = n.trim().parse().unwrap_or(0);
                }
            }
            _ => {}
        }
    }
    close(&mut e, &mut f);
    if !e.name.is_empty() {
        out.push(e);
    }
    out
}

fn write(a: &[Entry]) -> String {
    let clean = |s: &String| s.replace(['\t', '\n', '\r', '|'], " ");
    let mut s = String::from(HEAD);
    for e in a {
        s += &format!("\n{}\t{}\t{}\t{}", clean(&e.name), e.steam, e.dirs.iter().map(clean).collect::<Vec<_>>().join("|"), e.saves.iter().map(clean).collect::<Vec<_>>().join("|"));
    }
    s
}

fn read(s: &str) -> Option<Vec<Entry>> {
    let mut l = s.lines();
    (l.next()? == HEAD).then_some(())?;
    let cut = |s: &str| s.split('|').filter(|x| !x.is_empty()).map(String::from).collect();
    Some(l.filter_map(|l| {
        let mut p = l.split('\t');
        Some(Entry { name: p.next()?.into(), steam: p.next()?.parse().ok()?, dirs: cut(p.next()?), saves: cut(p.next()?) })
    }).collect())
}

/// The list, from the disk when it is recent enough. An old one is still used when the internet does not answer.
pub fn open(data: &Path) -> Result<Vec<Entry>, String> {
    static ONE: Mutex<Option<SystemTime>> = Mutex::new(None);
    let mut asked = ONE.lock().unwrap_or_else(|e| e.into_inner());
    let file = data.join("games.tsv");
    let old = std::fs::read_to_string(&file).ok().and_then(|s| read(&s));
    let fresh = file.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok()).is_some_and(|a| a < MONTH);
    let lately = asked.is_some_and(|t| t.elapsed().is_ok_and(|a| a < Duration::from_secs(1800)));
    if let Some(a) = old.as_ref().filter(|_| fresh || lately) {
        return Ok(a.clone());
    }
    if lately {
        return Err("The list of games did not arrive".into());
    }
    *asked = Some(SystemTime::now());
    let got = crate::net::agent().get(FROM).call().map_err(|e| e.to_string()).and_then(|r| {
        let mut s = String::new();
        r.into_reader().take(120 << 20).read_to_string(&mut s).map_err(|e| e.to_string())?;
        let a = parse(&s);
        // a page that says something else is not the list
        if a.len() < 10_000 { Err("The list of games looks wrong".to_string()) } else { Ok(a) }
    });
    match (got, old) {
        (Ok(a), _) => {
            let _ = std::fs::write(&file, write(&a));
            Ok(a)
        }
        (Err(_), Some(a)) => Ok(a),
        (Err(e), None) => Err(e),
    }
}

#[derive(Debug, Serialize, PartialEq)]
pub struct Hit {
    pub name: String,
    pub steam: u32,
}

/// Games whose name holds every word of `q`. The closest names come first.
pub fn search(a: &[Entry], q: &str) -> Vec<Hit> {
    let q = words(q);
    if q.join("").len() < 2 {
        return vec![];
    }
    let whole = q.join(" ");
    let mut hits: Vec<_> = a
        .iter()
        .filter_map(|e| {
            let w = words(&e.name);
            if !q.iter().all(|x| w.iter().any(|y| y.starts_with(x.as_str()))) {
                return None;
            }
            let n = w.join(" ");
            let rank = if n == whole { 0 } else if n.starts_with(&whole) { 1 } else { 2 };
            Some((rank, n.len(), e))
        })
        .collect();
    hits.sort_by_key(|h| (h.0, h.1));
    hits.into_iter().take(12).map(|(_, _, e)| Hit { name: e.name.clone(), steam: e.steam }).collect()
}

/// Words that name an edition, not another game.
pub fn plain(w: &[String]) -> String {
    const EDITION: [&str; 16] = ["the", "edition", "definitive", "complete", "ultimate", "deluxe", "standard", "gold", "premium", "goty", "special", "digital", "legendary", "enhanced", "windows", "pc"];
    w.join(" ").replace("game of the year", "").replace("directors cut", "").split(' ').filter(|x| !x.is_empty() && !EDITION.contains(x)).collect::<Vec<_>>().join("")
}

/// Steam's number for each name, 0 when the list has no game that is surely the same one.
pub fn named(a: &[Entry], names: &[String]) -> Vec<u32> {
    let mut exact: HashMap<String, u32> = HashMap::new();
    let mut near: HashMap<String, Option<u32>> = HashMap::new();
    for e in a.iter().filter(|e| e.steam > 0) {
        let w = words(&e.name);
        exact.entry(w.join("")).or_insert(e.steam);
        // two games that only differ by their edition are no answer, unless one of them has the plain name
        near.entry(plain(&w)).and_modify(|n| if *n != Some(e.steam) { *n = None }).or_insert(Some(e.steam));
    }
    names
        .iter()
        .map(|n| {
            let w = words(n);
            let p = plain(&w);
            exact.get(&w.join("")).or_else(|| exact.get(&p)).copied().or_else(|| near.get(&p).copied().flatten()).filter(|_| p.len() > 1).unwrap_or(0)
        })
        .collect()
}

/// The folders that the list calls `<winAppData>`, `<home>` and so on.
#[derive(Clone, Default)]
pub struct Places(Vec<(&'static str, PathBuf)>, Vec<crate::wine::Prefix>);

impl Places {
    pub fn here(documents: Option<PathBuf>) -> Self {
        let env = |k: &str| std::env::var_os(k).map(PathBuf::from);
        let mut a = Vec::new();
        if cfg!(windows) {
            a.extend([("<winDocuments>", documents), ("<winAppData>", env("APPDATA")), ("<winLocalAppData>", env("LOCALAPPDATA")), ("<winPublic>", env("PUBLIC")), ("<winProgramData>", env("ProgramData")), ("<winDir>", env("WINDIR")), ("<home>", env("USERPROFILE"))]);
            a.push(("<ubisoft>", env("ProgramFiles(x86)").map(|p| p.join("Ubisoft/Ubisoft Game Launcher/savegames"))));
        } else {
            let home = env("HOME");
            let or = |k: &str, d: &str| env(k).or_else(|| Some(home.clone()?.join(d)));
            a.extend([("<xdgConfig>", or("XDG_CONFIG_HOME", ".config")), ("<xdgData>", or("XDG_DATA_HOME", ".local/share")), ("<home>", home.clone())]);
        }
        a.push(("<steam>", crate::steam::root().map(|p| p.join("userdata"))));
        Places(a.into_iter().filter_map(|(k, v)| Some((k, v?))).collect(), crate::wine::all())
    }

    #[cfg(test)]
    pub fn of(a: Vec<(&'static str, PathBuf)>) -> Self {
        Places(a, vec![])
    }

    #[cfg(all(test, not(windows)))]
    pub fn with(a: Vec<(&'static str, PathBuf)>, p: Vec<crate::wine::Prefix>) -> Self {
        Places(a, p)
    }

    /// The same places, with the ones that Wine or Proton made for this game. On Windows nothing changes.
    pub fn of_game(&self, steam: u32, dir: &str) -> Cow<'_, Places> {
        match crate::wine::pick(&self.1, steam, Path::new(dir)) {
            Some(p) => Cow::Owned(Places(self.0.iter().cloned().chain(p.places()).collect(), vec![])),
            None => Cow::Borrowed(self),
        }
    }

    /// The places of each Wine folder that is not Steam's, on their own.
    pub fn others(&self) -> Vec<Places> {
        let mut seen = HashSet::new();
        self.1.iter().filter(|p| p.steam == 0 && seen.insert(p.at.clone())).map(|p| Places(p.places(), vec![])).collect()
    }

    /// `C:\Users\me\Documents\My Games\X` as `<winDocuments>/My Games/X`. `None` for a place that is not for saves.
    pub fn short(&self, p: &Path, base: Option<&Path>) -> Option<String> {
        let near = self.0.iter().filter(|x| x.0 != "<winDir>").map(|(k, d)| (*k, d.as_path())).chain(base.map(|b| ("<base>", b)));
        let (k, d) = near.filter(|(_, d)| p.starts_with(d) && p != *d).max_by_key(|(_, d)| d.components().count())?;
        let s = p.strip_prefix(d).ok()?.components().map(|c| c.as_os_str().to_string_lossy()).collect::<Vec<_>>().join("/");
        let s = format!("{k}/{s}");
        self.long(&s, base).is_some().then_some(s)
    }

    /// The other way round.
    pub fn long(&self, s: &str, base: Option<&Path>) -> Option<PathBuf> {
        let (k, rest) = s.split_once('/')?;
        let d = match k {
            "<base>" => base?.to_path_buf(),
            "<winDir>" => return None,
            // a Windows game on Linux has two of these: Wine's, and the account's own
            "<home>" if ["AppData", "Saved Games", "Documents"].iter().any(|d| rest.starts_with(d)) => self.all("<home>").last()?.clone(),
            k => self.get(k)?.clone(),
        };
        let bad = |c: &str| c.is_empty() || c == "." || c == ".." || c.contains(['\\', ':']) || c.eq_ignore_ascii_case("Start Menu") || c.eq_ignore_ascii_case("autostart");
        if rest.split('/').any(bad) {
            return None;
        }
        Some(rest.split('/').fold(d, |d, c| d.join(c)))
    }

    pub fn get(&self, k: &str) -> Option<&PathBuf> {
        self.0.iter().find(|x| x.0 == k).map(|x| &x.1)
    }

    fn all<'a>(&'a self, k: &'static str) -> impl Iterator<Item = &'a PathBuf> {
        self.0.iter().filter(move |x| x.0 == k).map(|x| &x.1)
    }
}

/// `save*.dat` against `save01.dat`, without minding capitals.
fn fits(pattern: &str, name: &str) -> bool {
    let (p, n): (Vec<char>, Vec<char>) = (pattern.to_lowercase().chars().collect(), name.to_lowercase().chars().collect());
    let (mut i, mut j, mut star) = (0, 0, None);
    while j < n.len() {
        if i < p.len() && p[i] == '*' {
            star = Some((i, j));
            i += 1;
        } else if i < p.len() && (p[i] == n[j] || p[i] == '?') {
            i += 1;
            j += 1;
        } else if let Some((s, at)) = star {
            i = s + 1;
            j = at + 1;
            star = Some((s, at + 1));
        } else {
            return false;
        }
    }
    p[i..].iter().all(|c| *c == '*')
}

/// What is called `name` in a folder. The list has the names as Windows takes them, so Linux may need other capitals.
fn cased(d: &Path, name: &str) -> Option<PathBuf> {
    let p = d.join(name);
    if p.exists() {
        return Some(p);
    }
    if cfg!(windows) { None } else { list(d).into_iter().find(|c| c.file_name().is_some_and(|n| n.to_string_lossy().eq_ignore_ascii_case(name))) }
}

/// The real files and folders behind one path of the list.
fn resolve(path: &str, places: &Places, base: Option<&Path>) -> Vec<PathBuf> {
    let mut parts = path.split('/').filter(|p| !p.is_empty() && *p != ".");
    let Some(first) = parts.next() else { return vec![] };
    let mut at = match (first, base) {
        ("<base>", Some(b)) => vec![b.to_path_buf()],
        (k, _) => places.0.iter().filter(|x| x.0 == k).map(|x| x.1.clone()).collect(),
    };
    let mut deep = 0;
    for p in parts {
        if p == ".." || p.starts_with("<") && p != "<storeUserId>" && p != "<osUserName>" {
            return vec![];
        }
        deep += 1;
        let p = p.replace("<storeUserId>", "*").replace("<osUserName>", "*");
        at = if p == "**" {
            at // what is under a folder is counted anyway
        } else if p.contains(['*', '?']) {
            at.iter().flat_map(|d| list(d)).filter(|f| f.file_name().is_some_and(|n| fits(&p, &n.to_string_lossy()))).take(64).collect()
        } else {
            at.into_iter().filter_map(|d| cased(&d, &p)).collect()
        };
        if at.is_empty() {
            return at;
        }
    }
    // a whole Documents folder is not one game's
    if deep == 0 { vec![] } else { at }
}

#[derive(Debug, Default, Clone, Serialize)]
pub struct Save {
    pub dir: String,
    pub files: u32,
    pub bytes: u64,
    /// Unix seconds.
    pub first: u64,
    pub last: u64,
    /// One time from each day on which something was saved, oldest first.
    pub days: Vec<u64>,
    /// Play time the save itself holds.
    pub played: Option<crate::hours::Hours>,
}

fn secs(t: std::io::Result<SystemTime>) -> Option<u64> {
    t.ok()?.duration_since(UNIX_EPOCH).ok().map(|d| d.as_secs()).filter(|s| *s > 1_000_000_000)
}

/// Dates and sizes only.
fn measure(roots: &[PathBuf]) -> Option<Save> {
    let mut s = Save { first: u64::MAX, ..Default::default() };
    let (mut days, mut seen) = (BTreeMap::new(), HashSet::new());
    let mut todo: Vec<(PathBuf, u8)> = roots.iter().map(|r| (r.clone(), 0)).collect();
    while let Some((p, deep)) = todo.pop() {
        let Ok(m) = p.symlink_metadata() else { continue };
        if m.is_dir() {
            if deep < 7 {
                todo.extend(list(&p).into_iter().map(|c| (c, deep + 1)));
            }
        } else if m.is_file() && seen.insert(p) {
            s.files += 1;
            s.bytes += m.len();
            for t in [secs(m.modified()), secs(m.created())].into_iter().flatten() {
                s.first = s.first.min(t);
                days.entry(t / 86_400).or_insert(t);
            }
            s.last = s.last.max(secs(m.modified()).unwrap_or(0));
            if s.files >= 4000 {
                break;
            }
        }
    }
    let root = roots.first()?;
    s.dir = if root.is_file() { root.parent()? } else { root }.to_string_lossy().into();
    s.days = days.into_values().collect();
    (s.files > 0 && s.last > 0).then_some(s)
}

/// The same, with the play time that is written in it.
fn timed(roots: &[PathBuf]) -> Option<Save> {
    let s = measure(roots)?;
    Some(Save { played: crate::hours::read(roots, s.first, s.last), ..s })
}

#[derive(Debug, Deserialize)]
pub struct Ask {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub dir: String,
    #[serde(default)]
    pub steam: u32,
    /// The name its copies are kept under, when the game has another one now.
    #[serde(default)]
    pub kept: String,
}

impl Ask {
    pub fn kept(&self) -> &str {
        if self.kept.is_empty() { &self.name } else { &self.kept }
    }
}

/// Folders named after a game's Steam number: Steam's own, one for each account, and the ones that copies without Steam use.
fn numbered(places: &Places) -> HashMap<u32, Vec<PathBuf>> {
    let mut out: HashMap<u32, Vec<PathBuf>> = HashMap::new();
    let mut add = |d: &Path, inner: &str| {
        for c in list(d) {
            let Some(id) = c.file_name().and_then(|n| n.to_str()).and_then(|n| n.parse::<u32>().ok()).filter(|id| *id > 9) else { continue };
            let at = if inner.is_empty() { c } else { c.join(inner) };
            if at.is_dir() {
                out.entry(id).or_default().push(at);
            }
        }
    };
    for user in places.get("<steam>").map(|d| list(d)).unwrap_or_default() {
        add(&user, "remote");
    }
    for name in ["GSE Saves", "Goldberg SteamEmu Saves"] {
        for d in places.all("<winAppData>").chain(places.all("<xdgData>")) {
            add(&d.join(name), "remote");
        }
    }
    for d in places.get("<winPublic>").map(|d| list(&d.join("Documents/Steam"))).unwrap_or_default() {
        add(&d, "remote");
    }
    out
}

/// A folder that holds something that looks like a save, not only settings.
fn has_save(d: &Path, deep: u8) -> bool {
    list(d).iter().any(|c| {
        let n = c.file_name().unwrap_or_default().to_string_lossy().to_lowercase();
        if c.is_dir() { deep > 0 && (n.contains("save") && !list(c).is_empty() || has_save(c, deep - 1)) } else { [".sav", ".save", ".sl2", ".ess"].iter().any(|e| n.ends_with(e)) || n.contains("save") || n.starts_with("slot") || n.starts_with("profile") || n.starts_with("user") && n.ends_with(".dat") }
    })
}

/// Folders where games that follow no rule keep a folder of their own name.
/// The second half says that the folder is there for saves; any other one has to look like it.
fn usual(places: &Places) -> HashMap<String, (PathBuf, bool)> {
    let mut out = HashMap::new();
    let mut add = |d: &Path, saves: bool| {
        for c in list(d).into_iter().filter(|c| c.is_dir()) {
            let n = words(&c.file_name().unwrap_or_default().to_string_lossy()).join("");
            if n.len() > 4 {
                out.entry(n).or_insert((c, saves));
            }
        }
    };
    if let Some(d) = places.get("<winDocuments>") {
        add(&d.join("My Games"), true);
    }
    for h in places.all("<home>") {
        add(&h.join("Saved Games"), true);
        // Unity puts each game in its maker's folder
        for maker in list(&h.join("AppData/LocalLow")) {
            add(&maker, true);
        }
    }
    if let Some(d) = places.get("<xdgConfig>") {
        for maker in list(&d.join("unity3d")) {
            add(&maker, true);
        }
    }
    // hidden folders of the account: the game's own, or its maker's with the game's inside
    for d in ["<winAppData>", "<winLocalAppData>", "<winProgramData>"].iter().filter_map(|k| places.get(k)) {
        add(d, false);
        const NOT: [&str; 12] = ["microsoft", "packages", "temp", "google", "nvidia", "nvidia corporation", "programs", "mozilla", "npm-cache", "package cache", "crashdumps", "steam"];
        for maker in list(d) {
            if !NOT.contains(&maker.file_name().unwrap_or_default().to_string_lossy().to_lowercase().as_str()) {
                add(&maker, false);
            }
        }
    }
    out
}

/// The saves of these games on this PC.
pub fn saves(book: &[Entry], places: &Places, games: &[Ask]) -> HashMap<String, Save> {
    roots(book, places, games).into_iter().filter_map(|(k, r)| Some((k, timed(&r)?))).collect()
}

/// The files and folders that hold them.
pub fn roots(book: &[Entry], places: &Places, games: &[Ask]) -> HashMap<String, Vec<PathBuf>> {
    let by_id: HashMap<u32, &Entry> = book.iter().filter(|e| e.steam > 0).map(|e| (e.steam, e)).collect();
    let by_name: HashMap<String, &Entry> = book.iter().map(|e| (words(&e.name).join(""), e)).collect();
    let (everyone, theirs) = (usual(places), numbered(places));
    games
        .iter()
        .map(|g| {
            let (places, own) = (places.of_game(g.steam, &g.dir), OnceCell::new());
            let (usual, numbered) = match &places {
                Cow::Borrowed(_) => (&everyone, &theirs),
                Cow::Owned(p) => { let o = own.get_or_init(|| (usual(p), numbered(p))); (&o.0, &o.1) }
            };
            let places = places.as_ref();
            let name = words(&g.name).join("");
            let base = Some(Path::new(&g.dir)).filter(|d| d.is_dir());
            let e = by_id.get(&g.steam).filter(|_| g.steam > 0).or_else(|| by_name.get(&name));
            let mut at: Vec<PathBuf> = e.map(|e| e.saves.iter().flat_map(|p| resolve(p, places, base)).collect()).unwrap_or_default();
            if at.is_empty() {
                at.extend(usual.get(&name).filter(|(d, sure)| *sure || has_save(d, 2)).map(|x| x.0.clone()));
            }
            for d in numbered.get(&g.steam).into_iter().flatten() {
                if !at.iter().any(|a| d.starts_with(a) || a.starts_with(d)) {
                    at.push(d.clone());
                }
            }
            (g.id.clone(), at)
        })
        .collect()
}

#[derive(Debug, Serialize)]
pub struct Left {
    pub name: String,
    pub steam: u32,
    /// Other games that keep their saves in the same place.
    pub others: Vec<String>,
    pub save: Save,
}

/// What the launchers on this PC already know about.
#[derive(Default)]
pub struct Launchers {
    pub steam: HashSet<u32>,
    /// The numbers of the Steam accounts, in both of their forms.
    pub accounts: Vec<String>,
}

impl Launchers {
    /// The launcher that a save belongs to, by where it is and by whose it is. Empty for a game that stands alone.
    /// A game that runs outside a launcher can use the same folder with a made-up account number, so the folder alone does not decide.
    fn whose(&self, dir: &Path, steam: u32, places: &Places) -> &'static str {
        if places.get("<steam>").is_some_and(|s| dir.starts_with(s)) || steam > 0 && self.steam.contains(&steam) {
            return "steam";
        }
        let parts: Vec<String> = dir.components().map(|c| c.as_os_str().to_string_lossy().to_lowercase()).collect();
        // an app from Microsoft's store keeps everything in a package of its own
        if parts.windows(2).any(|w| w[0] == "local" && w[1] == "packages") || parts.iter().any(|p| p == "systemappdata" || p == "wgs" || p == "xboxgames") {
            return "xbox";
        }
        if parts.iter().any(|p| p == "ubisoft game launcher") {
            return "ubisoft";
        }
        let mine = |n: &str| self.accounts.iter().any(|a| a.len() > 5 && n == a);
        if parts.iter().any(|p| mine(p)) || list(dir).iter().any(|c| c.is_dir() && c.file_name().is_some_and(|n| mine(&n.to_string_lossy()))) {
            return "steam";
        }
        ""
    }
}

/// Games that left saves on this PC and stand alone, and how many saves belong to each launcher.
#[derive(Debug, Default, Serialize)]
pub struct Lefts {
    pub games: Vec<Left>,
    pub theirs: BTreeMap<&'static str, usize>,
}

impl Lefts {
    /// Adds what another place had. A game that is in both keeps its newest save.
    pub fn join(&mut self, more: Lefts) {
        for g in more.games {
            match self.games.iter_mut().find(|x| x.name == g.name) {
                Some(x) if x.save.last < g.save.last => *x = g,
                Some(_) => {}
                None => self.games.push(g),
            }
        }
        for (k, n) in more.theirs {
            *self.theirs.entry(k).or_insert(0) += n;
        }
        self.games.sort_by_key(|l| std::cmp::Reverse(l.save.last));
    }
}

/// Games that left saves on this PC, installed or not. The newest save comes first.
/// The save of a launcher's game is only counted: that game is read from its launcher.
/// `step` hears how far it is: the part (`places`, then `saves`), which one of how many, and a name.
pub fn left(book: &[Entry], places: &Places, own: &Launchers, mut step: impl FnMut(&str, usize, usize, &str)) -> Lefts {
    let mut theirs = BTreeMap::new();
    let mut taken = HashSet::new();
    let mut by: BTreeMap<PathBuf, Vec<&Entry>> = BTreeMap::new();
    // most first folders are not there, so each is asked about once
    let mut there: HashMap<PathBuf, bool> = HashMap::new();
    for (i, e) in book.iter().enumerate() {
        if i % 400 == 0 {
            step("places", i, book.len(), "");
        }
        for s in &e.saves {
            let mut p = s.splitn(3, '/');
            let (Some(k), Some(first)) = (p.next(), p.next()) else { continue };
            let Some(root) = places.get(k) else { continue };
            if first.contains(['*', '<']) || p.next().is_none() && matches!(first.to_lowercase().as_str(), "my games" | "saved games" | "appdata" | "documents") {
                continue;
            }
            if !*there.entry(root.join(first)).or_insert_with(|| root.join(first).exists()) {
                continue;
            }
            // several patterns can point into one folder
            for f in resolve(s, places, None).into_iter().take(1) {
                let d = if f.is_file() { f.parent().map(Path::to_path_buf).unwrap_or(f) } else { f };
                let v = by.entry(d).or_default();
                if !v.iter().any(|x| x.name == e.name) {
                    v.push(e);
                }
            }
        }
    }
    // folders that say it with a number, and the ones named after a game the list has no place for
    let by_id: HashMap<u32, &Entry> = book.iter().filter(|e| e.steam > 0).map(|e| (e.steam, e)).collect();
    for (id, dirs) in numbered(places) {
        if let Some(e) = by_id.get(&id) {
            dirs.into_iter().for_each(|d| by.entry(d).or_default().push(e));
        }
    }
    let by_name: HashMap<String, &Entry> = book.iter().map(|e| (words(&e.name).join(""), e)).collect();
    for (name, (d, _)) in usual(places) {
        let Some(e) = by_name.get(&name) else { continue };
        if !by.iter().any(|(p, l)| p.starts_with(&d) || d.starts_with(p) || l.iter().any(|x| x.name == e.name)) && has_save(&d, 2) {
            by.insert(d, vec![e]);
        }
    }
    let mut seen = BTreeSet::new();
    let of = by.len();
    let mut out: Vec<Left> = by
        .into_iter()
        .enumerate()
        .filter(|(_, (d, _))| !places.0.iter().any(|p| p.1 == *d))
        .filter_map(|(i, (d, e))| {
            // the game that is on Steam is the likelier one
            let main = e.iter().find(|x| x.steam > 0).unwrap_or(&e[0]);
            step("saves", i, of, &main.name);
            let k = e.iter().map(|x| own.whose(&d, x.steam, places)).find(|k| !k.is_empty()).unwrap_or_default();
            if !k.is_empty() {
                if taken.insert(main.name.clone()) {
                    *theirs.entry(k).or_insert(0) += 1;
                }
                return None;
            }
            let save = timed(&[d])?;
            seen.insert(main.name.clone()).then(|| Left { name: main.name.clone(), steam: main.steam, others: e.iter().filter(|x| x.name != main.name).take(5).map(|x| x.name.clone()).collect(), save })
        })
        .collect();
    // a game can leave files in two places, one of them its launcher's
    out.retain(|l| !taken.contains(&l.name));
    out.sort_by_key(|l| std::cmp::Reverse(l.save.last));
    out.truncate(300);
    Lefts { games: out, theirs }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_in_every_place() {
        let t = Tmp::new("places");
        for f in ["steam/111/1145360/remote/Profile1.sav", "steam/111/760/remote/x.jpg", "roam/GSE Saves/500/remote/a.sav", "local/Maker/Odd Little Game/slot1.dat", "local/Some Editor/config.json", "local/Lone Game/cfg.ini"] {
            t.put(f, "0123456789");
        }
        let p = Places::of(vec![("<steam>", t.0.join("steam")), ("<winAppData>", t.0.join("roam")), ("<winLocalAppData>", t.0.join("local"))]);
        let e = |name: &str, steam| Entry { name: name.into(), steam, ..Default::default() };
        let book = [e("Hades", 1145360), e("Left 4 Dead", 500), e("Odd Little Game", 0), e("Some Editor", 0), e("Lone Game", 0)];
        let mut l: Vec<_> = left(&book, &p, &Launchers::default(), |_, _, _, _| {}).games.into_iter().map(|l| l.name).collect();
        l.sort();
        // Hades is in Steam's own folder, so it is read from Steam
        assert_eq!(l, ["Left 4 Dead", "Odd Little Game"]);
        let ask = |name: &str, steam| Ask { id: name.into(), name: name.into(), dir: String::new(), steam, kept: String::new() };
        let r = saves(&book, &p, &[ask("Hades", 1145360), ask("Odd Little Game", 0), ask("Lone Game", 0)]);
        assert!(r.len() == 2 && r["Hades"].dir.ends_with("remote"));
    }

    #[test]
    fn leaves_the_saves_of_launchers() {
        let t = Tmp::new("whose");
        for f in ["Local/Packages/Maker.Forza_8wek/SystemAppData/wgs/a/save.dat", "Local/Alone/Lone Wolf Tale/slot1.sav", "Local/Maker/Owned Thing/slot1.sav", "Local/Maker/Souls Like/76561197960265730/slot1.sav", "Local/Maker/Souls Copy/76561197960287930/slot1.sav"] {
            t.put(f, "0123456789");
        }
        let p = Places::of(vec![("<winLocalAppData>", t.0.join("Local"))]);
        let e = |name: &str, steam, save: &str| Entry { name: name.into(), steam, dirs: vec![], saves: if save.is_empty() { vec![] } else { vec![format!("<winLocalAppData>/{save}")] } };
        let book = [e("Forza", 0, "Packages/Maker.Forza_8wek/SystemAppData/wgs"), e("Lone Wolf Tale", 11, ""), e("Owned Thing", 22, ""), e("Souls Like", 33, ""), e("Souls Copy", 44, "")];
        let own = Launchers { steam: [22].into(), accounts: vec!["2".into(), "76561197960265730".into()] };
        let l = left(&book, &p, &own, |_, _, _, _| {});
        let mut n: Vec<_> = l.games.iter().map(|g| g.name.as_str()).collect();
        n.sort();
        assert_eq!(n, ["Lone Wolf Tale", "Souls Copy"]);
        assert_eq!((l.theirs.get("steam"), l.theirs.get("xbox")), (Some(&2), Some(&1)));
    }

    #[test]
    fn names_to_steam() {
        let e = |name: &str, steam| Entry { name: name.into(), steam, ..Default::default() };
        let a = [e("Control", 870780), e("Prey (2017)", 480490), e("Metro 2033", 43110), e("Alan Wake", 108710), e("Blasphemous", 774361), e("The Outer Worlds", 578650), e("Tomb Raider", 0)];
        let n = |s: &str| named(&a, &[s.to_string()])[0];
        assert_eq!([n("Control Ultimate Edition"), n("CONTROL™"), n("Outer Worlds"), n("Alan Wake 2"), n("Prey"), n("Tomb Raider"), n("")], [870780, 870780, 578650, 0, 0, 0, 0]);
    }

    use crate::found::tests::Tmp;

    const YAML: &str = r#"---
"\"LIFE\" not found":
  steam:
    id: 1908950
Hades:
  cloud:
    steam: true
  files:
    "<winDocuments>/Saved Games/Hades":
      tags:
        - config
        - save
      when:
        - os: windows
    "<xdgData>/Hades/<storeUserId>/save*.dat":
      tags:
        - save
      when:
        - os: linux
          store: steam
    "<home>/Hades settings":
      tags:
        - config
    "<home>/everywhere":
      tags:
        - save
  installDir:
    Hades: {}
    "Hades: Game": {}
  steam:
    id: 1145360
'X-Men Origins: Wolverine':
  installDir:
    X-Men Origins - Wolverine: {}
"#;

    #[test]
    fn reads_the_list_and_keeps_what_it_needs() {
        let a = parse(YAML);
        assert_eq!(a.iter().map(|e| e.name.as_str()).collect::<Vec<_>>(), ["\"LIFE\" not found", "Hades", "X-Men Origins: Wolverine"]);
        assert_eq!((a[1].steam, a[1].dirs.len()), (1145360, 2));
        if cfg!(not(windows)) {
            assert_eq!(a[1].saves, ["<winDocuments>/Saved Games/Hades", "<xdgData>/Hades/<storeUserId>/save*.dat", "<home>/everywhere"]);
        }
        assert_eq!(read(&write(&a)).unwrap(), a);
        assert!(read("something else").is_none());
        assert_eq!(search(&a, "wolverine x-men")[0].name, "X-Men Origins: Wolverine");
        assert_eq!(search(&a, "had")[0].steam, 1145360);
        assert!(search(&a, "zzz").is_empty() && search(&a, " ").is_empty());
    }

    #[test]
    fn names_with_stars() {
        assert!(fits("save*.dat", "Save01.dat") && fits("*", "x") && fits("a?c*", "abc") && !fits("save*.dat", "save01.bak") && !fits("a", "ab"));
    }

    #[test]
    #[cfg(not(windows))]
    fn finds_saves_and_never_a_whole_folder() {
        let t = Tmp::new("saves");
        let places = Places::of(vec![("<home>", t.0.clone()), ("<xdgData>", t.0.join("data")), ("<xdgConfig>", t.0.join("conf"))]);
        t.put("data/Hades/123/save1.dat", "12345");
        t.put("data/Hades/123/other.txt", "x");
        t.put("conf/unity3d/Maker/Hollow Knight/user1.dat", "x");
        let a = parse(YAML);
        let ask = |id: &str, name: &str, steam| Ask { id: id.into(), name: name.into(), dir: String::new(), steam, kept: String::new() };
        let s = saves(&a, &places, &[ask("a", "HADES", 0), ask("b", "Hollow Knight", 0), ask("c", "Nothing", 0)]);
        assert_eq!((s.len(), s["a"].files, s["a"].bytes, s["b"].files), (2, 1, 5, 1));
        assert!(s["a"].last > 0 && s["a"].days.len() == 1);
        let l = left(&a, &places, &Launchers::default(), |_, _, _, _| {}).games;
        assert_eq!((l.len(), l[0].name.as_str()), (1, "Hades"));
        assert!(resolve("<home>", &places, None).is_empty() && resolve("<home>/../x", &places, None).is_empty());
        t.put("data/GSE Saves/620/achievements.json", r#"{"ACH.A":{"earned":true,"earned_time":1700000000},"ACH.B":{"earned":false}}"#);
    }

    /// `BOOK=manifest.yaml cargo test real_list -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn real_list() {
        let y = std::fs::read_to_string(std::env::var("BOOK").unwrap()).unwrap();
        let t = std::time::Instant::now();
        let a = parse(&y);
        let w = write(&a);
        println!("{} games, {} with saves, {} KB, {:?}", a.len(), a.iter().filter(|e| !e.saves.is_empty()).count(), w.len() >> 10, t.elapsed());
        for q in ["x-men origins", "burnout", "need for speed most wanted", "max payne", "hollow knight"] {
            println!("{q}: {:?}", search(&a, q).iter().take(6).map(|h| (&h.name, h.steam)).collect::<Vec<_>>());
        }
        println!("odd: {:?}", a.iter().filter(|e| e.name.is_empty()).count());
    }
}

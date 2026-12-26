//! What every launcher reader gives back.

use serde::Serialize;
use serde_json::Value;
use std::path::{Path, PathBuf};

#[derive(Debug, Default, Clone, Serialize)]
pub struct Found {
    /// Launcher key, the same one the interface uses.
    pub src: &'static str,
    /// The launcher's own id of the game.
    pub id: String,
    pub name: String,
    pub installed: bool,
    pub path: String,
    pub size: u64,
    /// What opens the game: a launcher link, or a program inside `path`.
    pub launch: String,
    pub minutes: Option<u64>,
    /// Unix seconds.
    pub last: u64,
    pub tags: Vec<&'static str>,
    pub dev: String,
    pub year: u32,
    pub meta: u32,
    pub cover: String,
    pub hero: String,
    pub logo: String,
    /// The store's product number, when the game's files carry it.
    pub pid: String,
    /// Another folder the same game can run from.
    pub alt: String,
    /// A program that is not a game, such as a wallpaper.
    pub tool: bool,
    /// Achievements the launcher itself keeps as unlocked: its own key and Unix seconds.
    pub unlocked: Vec<(String, u64)>,
}

pub fn text(p: &Path) -> Option<String> {
    let b = std::fs::read(p).ok()?;
    Some(if b.starts_with(&[0xff, 0xfe]) {
        let u: Vec<u16> = b[2..].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
        String::from_utf16_lossy(&u)
    } else {
        String::from_utf8_lossy(&b).trim_start_matches('\u{feff}').to_string()
    })
}

pub fn str_of(v: &Value, k: &str) -> String {
    v[k].as_str().unwrap_or_default().to_string()
}

pub fn json(p: &Path) -> Option<Value> {
    serde_json::from_str(&text(p)?).ok()
}

pub fn list(p: &Path) -> Vec<PathBuf> {
    let mut a: Vec<_> = std::fs::read_dir(p).map(|d| d.flatten().map(|e| e.path()).collect()).unwrap_or_default();
    a.sort();
    a
}

/// Bytes under a folder. Links are not followed, so a loop cannot trap it.
pub fn folder_size(p: &Path) -> u64 {
    let mut todo = vec![p.to_path_buf()];
    let mut n = 0;
    while let Some(d) = todo.pop() {
        for e in std::fs::read_dir(d).into_iter().flatten().flatten() {
            match e.metadata() {
                Ok(m) if m.is_dir() => todo.push(e.path()),
                Ok(m) if m.is_file() => n += m.len(),
                _ => {}
            }
        }
    }
    n
}

/// The size of a game that a launcher looks after. Walking through every file is slow work for the disk, so it is done
/// again only when something in the folder changed, or after an hour.
pub fn known_size(p: &Path) -> u64 {
    type Sizes = std::collections::HashMap<PathBuf, (Option<std::time::SystemTime>, std::time::Instant, u64)>;
    static KNOWN: std::sync::Mutex<Option<Sizes>> = std::sync::Mutex::new(None);
    let changed = p.metadata().and_then(|m| m.modified()).ok();
    if let Some((c, at, n)) = KNOWN.lock().unwrap().as_ref().and_then(|k| k.get(p)) {
        if *c == changed && at.elapsed().as_secs() < 3600 {
            return *n;
        }
    }
    let n = folder_size(p);
    KNOWN.lock().unwrap().get_or_insert_with(Sizes::new).insert(p.to_path_buf(), (changed, std::time::Instant::now(), n));
    n
}

const NOT_GAMES: [&str; 26] = [
    "unins", "setup", "install", "redist", "crash", "report", "helper", "dxweb", "directx", "vcredist", "vc_red", "dotnet", "oalinst",
    "physx", "easyanticheat", "battleye", "beservice", "anticheat", "launcherpatcher", "cefprocess", "subprocess", "notification", "updater",
    "touchup", "cleanup", "benchmark",
];

pub fn is_helper(file: &str) -> bool {
    let f = file.to_lowercase();
    NOT_GAMES.iter().any(|x| f.contains(x))
}

/// The program that is most likely the game itself: near the top, not a helper, and close to the folder's name.
pub fn main_exe(dir: &Path) -> Option<PathBuf> {
    let letters = |s: &str| s.to_lowercase().chars().filter(|c| c.is_alphanumeric()).collect::<String>();
    let want = letters(&dir.file_name()?.to_string_lossy());
    let mut best: Option<(i64, PathBuf)> = None;
    let mut todo = vec![(dir.to_path_buf(), 0i64)];
    let mut seen = 0;
    while let Some((d, depth)) = todo.pop() {
        for p in list(&d) {
            seen += 1;
            if seen > 20_000 {
                break;
            }
            if p.is_dir() {
                if depth < 4 && !p.is_symlink() {
                    todo.push((p, depth + 1));
                }
                continue;
            }
            let name = p.file_name().unwrap_or_default().to_string_lossy().to_string();
            if !name.to_lowercase().ends_with(".exe") || is_helper(&name) {
                continue;
            }
            let stem = letters(&name[..name.len() - 4]);
            let mb = p.metadata().map(|m| m.len() / 1_000_000).unwrap_or(0) as i64;
            let near = if stem == want { 60 } else if !stem.is_empty() && (want.contains(&stem) || stem.contains(&want)) { 35 } else { 0 };
            let score = near + mb.min(40) - depth * 8 - if stem.contains("launcher") { 25 } else { 0 };
            if best.as_ref().map_or(true, |b| score > b.0) {
                best = Some((score, p));
            }
        }
    }
    best.map(|b| b.1)
}

#[derive(Debug, Serialize)]
pub struct Child {
    pub name: String,
    pub path: String,
    pub kind: &'static str,
    pub size: u64,
    pub exe: String,
    /// The files themselves say that this is a game. Without it, only a known name can.
    pub sure: bool,
    /// What the game's own files call it, the best first. Folder names are often shortened.
    pub names: Vec<String>,
    /// Its number on Steam, when a file carries it.
    pub app: String,
}

/// The texts of a program that Windows shows under Details, such as the product's name.
fn version_texts(p: &Path, keys: &[&str]) -> Vec<String> {
    use std::io::{Read, Seek, SeekFrom};
    let read = || -> std::io::Result<Vec<u8>> {
        let mut f = std::fs::File::open(p)?;
        let mut head = vec![0; 4096];
        let n = f.read(&mut head)?;
        head.truncate(n);
        // they are in the resources, and the table of sections says where those are
        let Some(at) = head.windows(8).position(|w| w == b".rsrc\0\0\0") else { return Ok(vec![]) };
        let word = |i: usize| head.get(at + i..at + i + 4).map_or(0, |b| u32::from_le_bytes(b.try_into().unwrap()));
        f.seek(SeekFrom::Start(word(20) as u64))?;
        let mut b = Vec::new();
        f.take(word(16).min(24 << 20) as u64).read_to_end(&mut b)?;
        Ok(b)
    };
    let b = read().unwrap_or_default();
    let u: Vec<u16> = b.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
    keys.iter()
        .filter_map(|k| {
            let k: Vec<u16> = k.encode_utf16().chain([0]).collect();
            let at = u.windows(k.len()).position(|w| w == k)? + k.len();
            let t: Vec<u16> = u[at..].iter().copied().skip_while(|c| *c == 0).take_while(|c| *c != 0).take(120).collect();
            let t = String::from_utf16_lossy(&t).trim().to_string();
            (t.len() > 1).then_some(t)
        })
        .collect()
}

/// The names and the Steam number that a game's files carry.
pub fn names_in(dir: Option<&Path>, exe: Option<&Path>) -> (Vec<String>, String) {
    let (mut names, mut app) = (Vec::new(), String::new());
    let mut todo: Vec<(PathBuf, u8)> = dir.map(|d| (d.to_path_buf(), 0)).into_iter().collect();
    while let Some((d, depth)) = todo.pop() {
        for p in list(&d).into_iter().take(400) {
            let n = lower(&p);
            if p.is_dir() {
                if n.ends_with("_data") {
                    // Unity: the maker on the first line, the game on the second
                    names.extend(text(&p.join("app.info")).and_then(|t| Some(t.lines().nth(1)?.trim().to_string())));
                } else if depth < 3 && !p.is_symlink() {
                    todo.push((p, depth + 1));
                }
            } else if n == "steam_appid.txt" && app.is_empty() {
                let id = text(&p).unwrap_or_default().trim().to_string();
                // 480 is Steam's own test game
                if !id.is_empty() && id != "480" && id.chars().all(|c| c.is_ascii_digit()) {
                    app = id;
                }
            } else if n.starts_with("goggame-") && n.ends_with(".info") {
                names.extend(json(&p).map(|v| str_of(&v, "name")));
            }
        }
    }
    if let Some(e) = exe {
        names.extend(version_texts(e, &["ProductName", "FileDescription"]));
    }
    // what engines and installer makers write there says nothing about the game
    let empty = ["unity", "unreal", "ue4", "ue5", "bootstrap", "setup", "installer", "installation", "application", "launcher", "godot", "gamemaker", "createdwith", "electron", "nw.js", "win32", "game"];
    names.retain(|n| !n.is_empty() && !empty.contains(&n.to_lowercase().replace(' ', "").as_str()) && !n.to_lowercase().starts_with("unreal") && !n.to_lowercase().contains("bootstrap"));
    let mut seen = Vec::new();
    names.retain(|n| !seen.contains(n) && { seen.push(n.clone()); true });
    (names, app)
}

const ARCHIVES: [&str; 5] = [".iso", ".msi", ".zip", ".rar", ".7z"];

/// Words that installer makers leave inside the programs they build.
const INSTALLERS: [&str; 6] = ["Inno Setup", "NullsoftInst", "Nullsoft.NSIS", "InstallShield", ".wixburn", "InstallAware"];

/// Whether a program is an installer, judged by what is inside it and not by its name.
pub fn is_installer(p: &Path) -> bool {
    use std::io::{Read, Seek, SeekFrom};
    let Ok(mut f) = std::fs::File::open(p) else { return false };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    const EDGE: u64 = 1 << 20;
    // the marks sit in the program part or in its resources, so the two ends are enough
    let mut b = Vec::new();
    let _ = (&mut f).take(EDGE).read_to_end(&mut b);
    if len > EDGE && f.seek(SeekFrom::Start(len.saturating_sub(EDGE / 2).max(EDGE))).is_ok() {
        let _ = f.take(EDGE / 2).read_to_end(&mut b);
    }
    if !b.starts_with(b"MZ") {
        return false;
    }
    let has = |n: &[u8]| b.windows(n.len()).any(|w| w == n);
    let wide = |s: &str| s.encode_utf16().flat_map(|c| c.to_le_bytes()).collect::<Vec<u8>>();
    if INSTALLERS.iter().any(|x| has(x.as_bytes())) {
        return true;
    }
    // the description Windows shows for the file
    let key = wide("FileDescription");
    let Some(at) = b.windows(key.len()).position(|w| w == key) else {
        return false;
    };
    let text: String = char::decode_utf16(b[at + 30..b.len().min(at + 230)].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])))
        .map(|c| c.unwrap_or(' '))
        .skip_while(|c| *c == '\0')
        .take_while(|c| *c != '\0')
        .collect::<String>()
        .to_lowercase();
    ["setup", "installer", "installation"].iter().any(|x| text.contains(x))
}

fn lower(p: &Path) -> String {
    p.file_name().unwrap_or_default().to_string_lossy().to_lowercase()
}

/// Signs that only a game that is already in place has.
fn looks_installed(inside: &[PathBuf]) -> bool {
    let mut libraries = 0;
    for p in inside {
        let n = lower(p);
        if p.is_dir() {
            if n.ends_with("_data") || n == "engine" || n == "monobleedingedge" {
                return true;
            }
        } else {
            // an uninstaller is left by the setup that already ran
            if (n.starts_with("unins") && n.ends_with(".exe")) || n == "unityplayer.dll" || n.starts_with("steam_api") || n.starts_with("goggame-") || n.ends_with(".pak") {
                return true;
            }
            libraries += n.ends_with(".dll") as u32;
        }
    }
    libraries >= 3
}

/// Programs that come beside a setup and are not it: DirectX and the like, checkers, launchers, extras.
const NOT_SETUPS: [&str; 41] = [
    "unins", "redist", "dxsetup", "dxwebsetup", "directx", "dotnet", "ndp4", "netfx", "oalinst", "openal", "physx", "xnafx", "gfwl", "xlive", "punkbuster", "pbsvc", "easyanticheat", "battleye", "battlesetup",
    "socialclub", "social-club", "rockstar-games", "steamsetup", "uplay", "ubisoftconnect", "originsetup", "originthin", "eadesktop", "eaapp", "epicinstaller", "epicgameslauncher", "galaxy", "quicksfv", "verify", "checksum", "crash",
    "report", "acrobat", "adberdr", "winrar", "7z",
];
/// Folders beside a setup that hold something else.
const NOT_SETUP_DIRS: [&str; 22] = [
    "redist", "_redist", "_commonredist", "commonredist", "directx", "dotnet", "support", "crack", "md5", "bonus", "extras", "extra", "soundtrack", "manual", "mods", "tools", "update", "updates", "patch", "patches", "dlc", "docs",
];

/// The one file that installs the game in `dir`: setup.exe itself when there is one, else the program that looks most
/// like a setup, an MSI, and a disc image last. It may sit in a folder such as Repack or Disc 1.
pub fn setup_file(dir: &Path) -> Option<PathBuf> {
    fn walk(dir: &Path, depth: u8, best: &mut Option<(i64, u64, PathBuf)>, left: &mut u32) {
        let inside = list(dir);
        // the pieces that Inno Setup leaves beside its program: setup-1.bin
        let bins: Vec<String> = inside.iter().map(|p| lower(p)).filter(|n| n.ends_with(".bin") || n.ends_with(".cab") || n.ends_with(".doi")).collect();
        for p in &inside {
            if *left == 0 {
                return;
            }
            *left -= 1;
            let n = lower(p);
            if p.is_dir() {
                if depth < 3 && !p.is_symlink() && !is_closed(&n) && !NOT_SETUP_DIRS.contains(&n.as_str()) {
                    walk(p, depth + 1, best, left);
                }
                continue;
            }
            let Some((stem, kind)) = n.rsplit_once('.') else { continue };
            if NOT_SETUPS.iter().any(|x| stem.contains(x)) {
                continue;
            }
            let mut score = match kind {
                "exe" => match stem {
                    "setup" => 100,
                    _ if stem.starts_with("setup") || stem.ends_with("setup") => 85,
                    "install" | "installer" => 80,
                    _ if stem.contains("setup") || stem.contains("install") => 70,
                    _ if is_installer(p) => 65,
                    "autorun" | "autoplay" | "start" => 30,
                    _ => continue,
                },
                "msi" => 55,
                "iso" => 20,
                _ => continue,
            };
            let first = stem.trim_end_matches(|c: char| c.is_ascii_digit());
            if kind == "exe" && bins.iter().any(|b| b.starts_with(stem) || b.starts_with(first)) {
                score += 12;
            }
            // more of the game, or a fix for it, and not the game
            if ["patch", "update", "hotfix", "dlc", "bonus", "soundtrack", "artbook", "language", "config", "settings"].iter().any(|x| stem.contains(x)) {
                score -= 40;
            }
            score -= depth as i64 * 6;
            let size = p.metadata().map(|m| m.len()).unwrap_or(0);
            if best.as_ref().is_none_or(|b| (score, size) > (b.0, b.1)) {
                *best = Some((score, size, p.clone()));
            }
        }
    }
    let mut best = None;
    walk(dir, 0, &mut best, &mut 6000);
    best.map(|b| b.2)
}

/// What Run setup opens for a kept path. A setup file that is really one stays, and anything else is looked for again.
pub fn setup_of(path: &Path) -> Option<PathBuf> {
    if path.is_dir() {
        return setup_file(path);
    }
    let n = lower(path);
    let (stem, kind) = n.rsplit_once('.')?;
    let wrong = NOT_SETUPS.iter().any(|x| stem.contains(x)) || !(kind == "msi" || kind == "iso" || kind == "exe" && file_kind(path) == Some("setup"));
    let there = path.is_file();
    if there && !wrong && kind != "iso" {
        return Some(path.into());
    }
    // the file beside it, only when the folder is this game's own
    let near = path.parent().filter(|d| d.parent().is_some() && !is_pile(&list(d))).and_then(setup_file);
    near.or_else(|| (there && !wrong).then(|| path.into()))
}

/// A folder holds either a game that is ready to play or the files that install it.
fn folder_kind(dir: &Path) -> Option<(&'static str, Option<PathBuf>)> {
    let inside = list(dir);
    let files: Vec<&PathBuf> = inside.iter().filter(|f| f.is_file()).collect();
    let named_setup = |n: &str| n.ends_with(".exe") && (n.contains("setup") || n.contains("install")) && !n.contains("unins");
    let exe = main_exe(dir);
    if looks_installed(&inside) {
        if let Some(e) = exe {
            return Some(("installed", Some(e)));
        }
    }
    let installer = files.iter().any(|f| {
        let n = lower(f);
        named_setup(&n) || n.ends_with(".msi") || n.ends_with(".iso") || (n.ends_with(".exe") && !n.starts_with("unins") && is_installer(f))
    });
    if installer {
        return Some(("setup", None));
    }
    match exe {
        // zips beside a game are extras, so the game wins
        Some(e) if !is_installer(&e) => Some(("installed", Some(e))),
        Some(_) => Some(("setup", None)),
        None => files.iter().any(|f| ARCHIVES.iter().any(|x| lower(f).ends_with(x))).then_some(("setup", None)),
    }
}

/// One file the owner chose, or one lying directly in a watched folder.
pub fn file_kind(p: &Path) -> Option<&'static str> {
    let n = lower(p);
    if ARCHIVES.iter().any(|x| n.ends_with(x)) {
        return Some("setup");
    }
    if !n.ends_with(".exe") || n.starts_with("unins") {
        return None;
    }
    if n.contains("setup") || n.contains("install") || is_installer(p) {
        return Some("setup");
    }
    (!is_helper(&n)).then_some("installed")
}

/// Folders that are part of a game or of its setup, and never the name of one.
fn is_part(dir: &Path) -> bool {
    let n = lower(dir);
    let disc = ["disc", "disk", "cd", "dvd"].iter().any(|d| n.strip_prefix(d).is_some_and(|r| r.trim_matches([' ', '_', '-']).parse::<u8>().is_ok()));
    let words = [
        "bin", "bin32", "bin64", "binaries", "win", "win32", "win64", "x64", "x86", "windows", "pc", "game", "games_data", "engine", "system", "system32", "build", "client", "release", "retail", "shipping",
        "dist", "app", "exe", "data", "content", "tools", "launcher", "support", "redist", "_redist", "_commonredist", "commonredist", "directx", "crack", "update", "updates", "patch", "patches", "dlc", "bonus",
        "extras", "extra", "md5", "mods", "soundtrack", "manual", "setup", "installer", "install", "repack", "__installer",
    ];
    disc || words.contains(&n.as_str())
}

/// Folders that are never looked into.
fn is_closed(name: &str) -> bool {
    name.starts_with(['.', '$']) || ["system volume information", "windows", "windowsapps", "node_modules"].contains(&name.to_lowercase().as_str())
}

/// Whether a program or a disc image is anywhere near the top of a folder. Pictures, videos and documents are not.
fn has_program(dir: &Path, depth: u8) -> bool {
    let inside = list(dir);
    inside.iter().any(|p| {
        let n = lower(p);
        p.is_file() && ((n.ends_with(".exe") && !n.starts_with("unins")) || n.ends_with(".iso") || n.ends_with(".msi"))
    }) || depth > 0 && inside.iter().any(|p| p.is_dir() && !p.is_symlink() && !is_closed(&lower(p)) && has_program(p, depth - 1))
}

/// Setups of different games that lie in one folder are told apart by how their names start.
fn is_pile(files: &[PathBuf]) -> bool {
    let mut starts: Vec<String> = files
        .iter()
        .filter(|f| {
            let n = lower(f);
            // a checker or DirectX beside a setup is not another game
            if n.rsplit_once('.').is_some_and(|(stem, _)| NOT_SETUPS.iter().any(|x| stem.contains(x))) {
                return false;
            }
            n.ends_with(".iso") || n.ends_with(".msi") || ARCHIVES[2..].iter().any(|x| n.ends_with(x)) || n.ends_with(".exe") && file_kind(f).is_some()
        })
        .map(|f| lower(f).replace("setup", "").replace("install", "").chars().filter(|c| c.is_alphabetic()).take(4).collect())
        .collect();
    starts.sort();
    starts.dedup();
    starts.len() >= 3
}

fn one_file(p: &Path) -> Option<Child> {
    let kind = file_kind(p)?;
    let size = p.metadata().ok()?.len();
    let archive = ARCHIVES[2..].iter().any(|x| lower(p).ends_with(x));
    Some(Child {
        name: p.file_stem()?.to_string_lossy().to_string(),
        path: p.to_string_lossy().into(),
        kind,
        size,
        exe: if archive { String::new() } else { p.to_string_lossy().into() },
        names: names_in(None, Some(p)).0,
        app: String::new(),
        sure: kind == "setup" && !archive && size > BIG,
    })
}

/// Setups smaller than this are more often drivers and tools than games.
const BIG: u64 = 200_000_000;

fn whole(dir: &Path, kind: &'static str, exe: Option<PathBuf>, inside: &[PathBuf]) -> Child {
    let size = folder_size(dir);
    // zips alone could hold anything
    let only_zips = kind == "setup" && !has_program(dir, 1);
    let exe = if kind == "setup" { setup_file(dir) } else { exe };
    let (names, app) = names_in(Some(dir), exe.as_deref().filter(|e| lower(e).ends_with(".exe")));
    Child {
        name: dir.file_name().unwrap_or_default().to_string_lossy().to_string(),
        path: dir.to_string_lossy().into(),
        kind,
        size,
        names,
        exe: exe.map(|e| e.to_string_lossy().into()).unwrap_or_default(),
        sure: if kind == "setup" { size > BIG && !only_zips } else { looks_installed(inside) || !app.is_empty() },
        app,
    }
}

/// Finds the games in a folder. A game's own folder is one game and is not looked into, and any other folder is only a
/// place that holds things, so the search goes on inside it.
fn search(dir: &Path, depth: u8, out: &mut Vec<Child>) {
    let inside = list(dir);
    let files: Vec<PathBuf> = inside.iter().filter(|p| p.is_file()).cloned().collect();
    let (parts, places): (Vec<PathBuf>, Vec<PathBuf>) =
        inside.iter().filter(|p| p.is_dir() && !p.is_symlink() && !is_closed(&p.file_name().unwrap_or_default().to_string_lossy())).cloned().partition(|p| is_part(p));
    let placed = looks_installed(&inside);
    let holds = || places.iter().filter(|p| has_program(p, 2)).count();
    let direct = files.iter().any(|f| file_kind(f).is_some());
    if placed || direct && !is_pile(&files) && holds() < 2 || !direct && parts.iter().any(|p| has_program(p, 3)) {
        // the program can sit deeper, and a setup can sit in a folder such as Repack or Disc 1
        if let Some((kind, exe)) = folder_kind(dir).or_else(|| parts.iter().find_map(|p| folder_kind(p))) {
            out.push(whole(dir, kind, exe, &inside));
            return;
        }
    }
    out.extend(files.iter().filter_map(|f| one_file(f)));
    if depth > 0 {
        for p in &places {
            search(p, depth - 1, out);
        }
    }
}

/// Every game and setup in a folder that the owner chose, however deep they are sorted.
/// `tell` hears each name before it is read, with its place in the list.
pub fn look(dir: &Path, tell: impl Fn(usize, usize, &str)) -> Vec<Child> {
    let mut out = Vec::new();
    let inside = list(dir);
    // the owner may have chosen the game's own folder
    if looks_installed(&inside) {
        tell(0, 1, &dir.file_name().unwrap_or_default().to_string_lossy());
        search(dir, 0, &mut out);
        return out;
    }
    let of = inside.len();
    for (at, p) in inside.iter().enumerate() {
        let name = p.file_name().unwrap_or_default().to_string_lossy().to_string();
        tell(at, of, &name);
        if p.is_file() {
            out.extend(one_file(p));
        } else if !is_closed(&name) && !p.is_symlink() {
            search(p, 4, &mut out);
        }
    }
    // a setup folder that was chosen itself: its loose files are one thing
    if !out.is_empty() && !is_pile(&inside) && out.iter().all(|c| Path::new(&c.path).is_file()) {
        let mut one = Vec::new();
        search(dir, 0, &mut one);
        if one.len() == 1 {
            return one;
        }
    }
    out
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// A folder of its own for one test, removed when the test ends.
    pub struct Tmp(pub PathBuf);
    impl Tmp {
        pub fn new(n: &str) -> Self {
            let p = std::env::temp_dir().join(format!("loadout-test-{n}-{}", std::process::id()));
            std::fs::create_dir_all(&p).unwrap();
            Tmp(p)
        }
        pub fn put(&self, at: &str, b: impl AsRef<[u8]>) -> PathBuf {
            let p = self.0.join(at);
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(&p, b).unwrap();
            p
        }
    }
    impl Drop for Tmp {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn finds_the_game_and_not_its_helpers() {
        let t = Tmp::new("exe");
        t.put("Hollow Knight/UnityCrashHandler64.exe", vec![0; 3_000_000]);
        t.put("Hollow Knight/hollow_knight.exe", vec![0; 600_000]);
        t.put("Hollow Knight/redist/vc_redist.x64.exe", vec![0; 9_000_000]);
        assert!(main_exe(&t.0.join("Hollow Knight")).unwrap().ends_with("hollow_knight.exe"));
    }

    #[test]
    fn tells_a_setup_from_an_installed_game() {
        let t = Tmp::new("look");
        t.put("Cuphead_v1.3.4/setup.exe", vec![0; 2000]);
        t.put("Cuphead_v1.3.4/setup-1.bin", vec![0; 5000]);
        t.put("OpenTTD/openttd.exe", vec![0; 1000]);
        t.put("Photos/a.jpg", "x");
        t.put("Sifu.iso", vec![0; 700]);
        let a = look(&t.0, |_, _, _| {});
        let got: Vec<_> = a.iter().map(|c| (c.name.as_str(), c.kind, c.size)).collect();
        assert_eq!(got, [("Cuphead_v1.3.4", "setup", 7000), ("OpenTTD", "installed", 1000), ("Sifu", "setup", 700)]);
    }

    #[test]
    fn finds_the_file_that_installs() {
        let t = Tmp::new("setup-file");
        let inno = b"MZ .... Inno Setup Setup Data (6.0) ....".to_vec();
        for (n, b) in [
            ("Repack/_Redist/dxwebsetup.exe", &b"MZ"[..]), ("Repack/_Redist/vcredist_x64.exe", b"MZ"), ("Repack/QuickSFV.exe", b"MZ"), ("Repack/DXSETUP.exe", b"MZ big big big"), ("Repack/setup.exe", b"MZ"), ("Repack/setup-1.bin", b"x"),
            ("GOG/setup_cuphead_1.3.4_(64bit).exe", &inno), ("GOG/setup_cuphead_1.3.4_(64bit)-1.bin", b"x"), ("GOG/setup_cuphead_dlc_1.0.exe", &inno), ("GOG/patch_cuphead_1.3.3.exe", &inno),
            ("Named/Celeste.exe", &inno), ("Named/readme.txt", b"x"),
            ("Discs/Disc 1/autorun.exe", b"MZ"), ("Discs/Disc 1/Setup.exe", b"MZ"), ("Discs/Disc 2/data.cab", b"x"),
            ("Image/Sifu.iso", b"x"), ("Zips/part1.rar", b"x"),
        ] {
            t.put(n, b);
        }
        let of = |d: &str| setup_file(&t.0.join(d)).map(|p| p.strip_prefix(&t.0).unwrap().to_string_lossy().replace('\\', "/"));
        assert_eq!(of("Repack").as_deref(), Some("Repack/setup.exe"));
        assert_eq!(of("GOG").as_deref(), Some("GOG/setup_cuphead_1.3.4_(64bit).exe"));
        assert_eq!(of("Named").as_deref(), Some("Named/Celeste.exe"));
        assert_eq!(of("Discs").as_deref(), Some("Discs/Disc 1/Setup.exe"));
        assert_eq!(of("Image").as_deref(), Some("Image/Sifu.iso"));
        assert_eq!(of("Zips"), None);
        // what an older scan kept: the folder, or the wrong file beside the right one
        let kept = |p: &str| setup_of(&t.0.join(p)).map(|p| p.file_name().unwrap().to_string_lossy().to_string());
        assert_eq!(kept("Repack").as_deref(), Some("setup.exe"));
        assert_eq!(kept("Repack/DXSETUP.exe").as_deref(), Some("setup.exe"));
        assert_eq!(kept("Repack/QuickSFV.exe").as_deref(), Some("setup.exe"));
        assert_eq!(kept("GOG/setup_cuphead_dlc_1.0.exe").as_deref(), Some("setup_cuphead_dlc_1.0.exe"));
        // a folder scan gives the file with the folder
        let l = look(&t.0, |_, _, _| {});
        assert!(l.iter().find(|c| c.name == "Repack").unwrap().exe.ends_with("setup.exe"));
        assert_eq!(l.iter().find(|c| c.name == "Zips").unwrap().exe, "");
    }

    #[test]
    fn tells_a_setup_from_a_game() {
        let t = Tmp::new("kind");
        let game = |n: &str| t.put(n, b"MZ a game".to_vec());
        let inno = |n: &str| t.put(n, b"MZ .... Inno Setup Setup Data (6.0) ....".to_vec());
        // a game with a zip of extras and a settings tool called setup
        game("Blasphemous/Blasphemous.exe");
        t.put("Blasphemous/Blasphemous_Data/level0", b"x");
        t.put("Blasphemous/soundtrack.zip", b"x");
        game("Blasphemous/setup.exe");
        // installers that do not say so in their name
        inno("Celeste/Celeste.exe");
        inno("Hades.exe");
        t.put("Stardew/setup-1.bin", b"x");
        game("Stardew/setup.exe");
        game("Stardew/MD5/QuickSFV.exe");
        game("Braid/Braid.exe");
        t.put("Braid/extras.rar", b"x");
        let got: Vec<_> = look(&t.0, |_, _, _| {}).into_iter().map(|c| (c.name, c.kind)).collect();
        assert_eq!(got, [("Blasphemous".to_string(), "installed"), ("Braid".into(), "installed"), ("Celeste".into(), "setup"), ("Hades".into(), "setup"), ("Stardew".into(), "setup")]);
    }

    #[test]
    fn looks_inside_sorted_folders_and_leaves_what_is_not_a_game() {
        let t = Tmp::new("deep");
        for (at, n) in [
            ("RPG/Hades/Hades.exe", 900),
            ("RPG/Hades/UnityPlayer.dll", 5),
            ("RPG/Old/Fallout/Fallout.exe", 900),
            ("RPG/Old/Fallout/box art/cover.jpg", 9),
            ("Indie/Katana ZERO/Katana.ZERO.v1.2/Katana ZERO.exe", 900),
            ("Celeste/bin/x64/Celeste.exe", 900),
            ("Cuphead/Repack/setup.exe", 900),
            ("Setups/Hollow Knight setup.exe", 900),
            ("Setups/Sifu.iso", 900),
            ("Setups/Limbo.iso", 900),
            ("Photos/2024/beach.jpg", 9),
            ("Photos/2024/album.zip", 9),
            ("Videos/clip.mp4", 9),
            ("notes.txt", 1),
        ] {
            t.put(at, vec![0; n]);
        }
        let got: Vec<_> = look(&t.0, |_, _, _| {}).into_iter().map(|c| (c.name, c.kind, c.sure)).collect();
        let want = [
            ("Celeste", "installed", false),
            ("Cuphead", "setup", false),
            ("Katana.ZERO.v1.2", "installed", false),
            // a zip is offered only when its name is a known game
            ("2024", "setup", false),
            ("Hades", "installed", true),
            ("Fallout", "installed", false),
            ("Hollow Knight setup", "setup", false),
            ("Limbo", "setup", false),
            ("Sifu", "setup", false),
        ];
        assert_eq!(got, want.map(|(n, k, s)| (n.to_string(), k, s)));
        // the folder of one game
        assert_eq!(look(&t.0.join("RPG/Hades"), |_, _, _| {}).into_iter().map(|c| c.name).collect::<Vec<_>>(), ["Hades"]);
        assert_eq!(look(&t.0.join("RPG/Old/Fallout"), |_, _, _| {}).into_iter().map(|c| c.name).collect::<Vec<_>>(), ["Fallout"]);
    }

    #[test]
    fn reads_the_name_from_the_files() {
        let t = Tmp::new("names");
        t.put("ktn_v1.2/ktn.exe", {
            let wide = |s: &str| s.encode_utf16().chain([0]).flat_map(|c| c.to_le_bytes()).collect::<Vec<u8>>();
            let res = [wide("FileDescription"), wide("Unity Player Bootstrap"), wide("ProductName"), vec![0, 0], wide("Katana ZERO")].concat();
            let mut b = b"MZ".to_vec();
            b.resize(512, 0);
            b.extend(b".rsrc\0\0\0");
            b.extend([0; 8]);
            b.extend((res.len() as u32).to_le_bytes());
            b.extend(4096u32.to_le_bytes());
            b.resize(4096, 0);
            b.extend(res);
            b
        });
        t.put("hk/hk.exe", "x");
        t.put("hk/hk_Data/app.info", "Team Cherry\nHollow Knight");
        t.put("hk/steam_settings/steam_appid.txt", "367520\n");
        let got: Vec<_> = look(&t.0, |_, _, _| {}).into_iter().map(|c| (c.name, c.names, c.app)).collect();
        assert_eq!(got, [("hk".to_string(), vec!["Hollow Knight".to_string()], "367520".to_string()), ("ktn_v1.2".into(), vec!["Katana ZERO".into()], "".into())]);
    }
}

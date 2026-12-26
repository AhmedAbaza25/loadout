//! Epic Games, from what its launcher keeps on this PC. Nothing is asked from Epic itself.
//!
//! The launcher that came out at the end of 2026 keeps everything of one Windows user in
//! `%LOCALAPPDATA%\com.epicgames.eglv2`: `installations.jsonl` (what is installed),
//! `cache\prod\account\<id>\library-cache.json` (what is owned), `playtime-cache.json` beside it,
//! `cache\prod\catalog-cache.json` (names and pictures) and `last-played.json`. Moving to it removes the
//! files of the older launcher, which were `.item` files and `catcache.bin` in ProgramData. Installs of both
//! can also be noted by Epic Online Services, in `.egi` files. All of them are read, the newest first.

use crate::found::{known_size, json, list, str_of, text, Found};
use serde::Serialize;
use serde_json::Value;
use std::collections::HashMap;
use std::path::{Path, PathBuf};

const NEW: &str = "com.epicgames.eglv2";

#[derive(Default)]
pub struct Dirs {
    /// Data folders of the new launcher.
    new: Vec<PathBuf>,
    /// Folders that hold `Manifests` and `Catalog` of the older one.
    old: Vec<PathBuf>,
    /// `.egi` files.
    eos: Vec<PathBuf>,
}

impl Dirs {
    #[cfg(windows)]
    pub fn here() -> Self {
        use winreg::{enums::*, RegKey};
        let env = |k| PathBuf::from(std::env::var_os(k).unwrap_or_default());
        let (data, local) = (env("ProgramData").join("Epic"), env("LOCALAPPDATA"));
        let mut d = Dirs {
            new: vec![local.join(NEW)],
            old: vec![data.join(r"EpicGamesLauncher\Data"), local.join(r"EpicGamesLauncher\Saved\Data")],
            eos: vec![data.join(r"EpicOnlineServicesShared\InstallHelper\InstalledItems")],
        };
        // either launcher writes where its data is, in case the owner moved it
        for (root, key) in [(HKEY_CURRENT_USER, r"Software\Epic Games\EpicGamesLauncher"), (HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Epic Games\EpicGamesLauncher")] {
            let Some(at) = RegKey::predef(root).open_subkey(key).ok().and_then(|k| k.get_value::<String, _>("AppDataPath").ok()) else { continue };
            let at = PathBuf::from(at.trim_end_matches(['\\', '/']));
            for list in [&mut d.new, &mut d.old] {
                if !at.as_os_str().is_empty() && !list.contains(&at) {
                    list.push(at.clone());
                }
            }
        }
        d
    }

    #[cfg(not(windows))]
    pub fn here() -> Self {
        let share = std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).or_else(|| Some(PathBuf::from(std::env::var_os("HOME")?).join(".local/share")));
        Dirs { new: share.map(|s| s.join(NEW)).into_iter().collect(), ..Default::default() }
    }

    #[cfg_attr(not(windows), allow(dead_code))]
    pub fn any(&self) -> bool {
        self.new.iter().any(|d| d.join("installations.jsonl").is_file() || d.join("cache").is_dir()) || self.old.iter().any(|d| d.join("Manifests").is_dir())
    }
}

/// One of the launcher's files and how much was in it. For the report, when games are missing.
#[derive(Serialize)]
pub struct Seen {
    path: String,
    there: bool,
    bytes: u64,
    entries: usize,
}

pub fn seen(d: &Dirs) -> Vec<Seen> {
    let mut out = Vec::new();
    let mut add = |p: PathBuf, entries: usize| {
        let m = p.metadata().ok();
        out.push(Seen { there: m.is_some(), bytes: m.map_or(0, |m| m.len()), entries, path: p.to_string_lossy().into() })
    };
    let count = |v: Option<Value>| v.map_or(0, |v| v["items"].as_array().map_or_else(|| v["items"].as_object().map_or(0, |o| o.len()), |a| a.len()));
    for r in &d.new {
        add(r.join("installations.jsonl"), journal(r).len());
        add(r.join(CATALOG), count(json(&r.join(CATALOG))));
        for a in list(&r.join("cache/prod/account")) {
            add(a.join(LIBRARY), count(json(&a.join(LIBRARY))));
            add(a.join(PLAYED), count(json(&a.join(PLAYED))));
        }
    }
    for r in &d.old {
        add(r.join("Manifests"), list(&r.join("Manifests")).len());
        add(r.join("Catalog/catcache.bin"), old_catalog(r).len());
    }
    for r in &d.eos {
        add(r.clone(), list(r).len());
    }
    out
}

const CATALOG: &str = "cache/prod/catalog-cache.json";
const LIBRARY: &str = "library-cache.json";
const PLAYED: &str = "playtime-cache.json";

/// What names a game at Epic: its namespace, its catalogue item and its app.
#[derive(Default, Clone)]
struct Id {
    space: String,
    item: String,
    app: String,
}

impl Id {
    fn link(&self) -> String {
        // the whole id is the surest, and the app alone also works
        let id = if self.space.is_empty() || self.item.is_empty() { self.app.clone() } else { format!("{}%3A{}%3A{}", self.space, self.item, self.app) };
        format!("com.epicgames.launcher://apps/{id}?action=launch&silent=true")
    }
}

type Catalog = HashMap<String, Value>;

/// False for add-ons, engines, plugins and the like. What the catalogue does not describe gets the benefit of the doubt.
fn is_game(v: Option<&Value>, app: &str) -> bool {
    if app.is_empty() || app.starts_with("UE_") {
        return false;
    }
    let Some(v) = v else { return true };
    let kinds: Vec<&str> = v["categories"].as_array().map(|a| a.iter().filter_map(|c| c["path"].as_str()).collect()).unwrap_or_default();
    let extra = v["mainGameItem"]["id"].as_str().is_some_and(|m| !m.is_empty()) || kinds.iter().any(|k| k.starts_with("addons") || *k == "digitalextras");
    // a phone version has its own app
    let pc = v["releaseInfo"].as_array().and_then(|a| a.iter().find(|r| r["appId"] == *app)).and_then(|r| r["platform"].as_array().cloned()).unwrap_or_default();
    let phone = !pc.is_empty() && !pc.iter().filter_map(|p| p.as_str()).any(|p| p.starts_with("Win") || p == "Linux");
    !extra && !phone && (kinds.is_empty() || kinds.iter().any(|k| *k == "games" || k.starts_with("games/")))
}

fn describe(g: &mut Found, v: Option<&Value>) {
    let Some(v) = v else { return };
    let art = |kinds: &[&str]| {
        let all = v["keyImages"].as_array()?;
        kinds.iter().find_map(|k| all.iter().find(|i| i["type"] == **k)).map(|i| str_of(i, "url")).filter(|u| u.starts_with("https://"))
    };
    g.cover = art(&["DieselGameBoxTall", "OfferImageTall"]).unwrap_or_default();
    g.hero = art(&["DieselGameBox", "OfferImageWide"]).unwrap_or_default();
    g.logo = art(&["DieselGameBoxLogo"]).unwrap_or_default();
    g.dev = str_of(v, "developer");
    let title = str_of(v, "title");
    if !title.is_empty() {
        g.name = title;
    }
}

fn path_of(p: &str) -> String {
    let p = p.trim_start_matches(r"\\?\");
    let p = if p.as_bytes().get(1) == Some(&b':') { p.replace('/', "\\") } else { p.to_string() };
    if p.len() > 3 { p.trim_end_matches(['\\', '/']).to_string() } else { p }
}

/// The last line of each installation says how it stands now.
fn journal(root: &Path) -> Vec<Value> {
    let mut order = Vec::new();
    let mut last: HashMap<String, Value> = HashMap::new();
    for line in text(&root.join("installations.jsonl")).unwrap_or_default().lines() {
        let Ok(v) = serde_json::from_str::<Value>(line) else { continue };
        let id = str_of(&v, "installationId");
        if !id.is_empty() && last.insert(id.clone(), v).is_none() {
            order.push(id);
        }
    }
    order.iter().filter_map(|id| last.remove(id)).filter(|v| v["deleted"] != true && v["complete"] == true && str_of(v, "parentInstallationId").is_empty()).collect()
}

fn installed(d: &Dirs, cat: &Catalog) -> Vec<Found> {
    let mut out: Vec<Found> = Vec::new();
    let mut add = |id: Id, dir: &str, name: String, size: u64| {
        let known = cat.get(&id.item);
        if dir.is_empty() || !is_game(known, &id.app) || out.iter().any(|g| g.id == id.app) {
            return;
        }
        let path = path_of(dir);
        let mut g = Found { src: "epic", launch: id.link(), id: id.app, name, installed: true, ..Default::default() };
        describe(&mut g, known);
        if g.name.is_empty() {
            g.name = path.rsplit(['\\', '/']).next().unwrap_or_default().to_string();
        }
        g.size = if size > 0 { size } else { known_size(Path::new(&path)) };
        g.path = path;
        out.push(g);
    };
    // Epic Online Services knows the size, so it goes before the journal
    for v in d.eos.iter().flat_map(|r| list(r)).filter(|p| p.extension().is_some_and(|e| e == "egi")).filter_map(|p| json(&p)) {
        let v = &v["v4"];
        if v["state"] == "Installed" && Path::new(&str_of(v, "dir")).is_dir() {
            add(Id { space: str_of(v, "sandboxId"), item: str_of(v, "itemId"), app: str_of(v, "artifactId") }, &str_of(v, "dir"), String::new(), v["manifestData"]["buildSize"].as_u64().unwrap_or(0));
        }
    }
    for v in d.new.iter().flat_map(|r| journal(r)) {
        add(Id { space: str_of(&v, "namespace"), item: str_of(&v, "itemId"), app: str_of(&v, "artifactId") }, &str_of(&v, "dir"), String::new(), 0);
    }
    for v in d.old.iter().flat_map(|r| list(&r.join("Manifests"))).filter(|p| p.extension().is_some_and(|e| e == "item")).filter_map(|p| json(&p)) {
        let (app, main) = (str_of(&v, "AppName"), str_of(&v, "MainGameAppName"));
        let game = v["AppCategories"].as_array().map_or(true, |a| a.iter().any(|c| c == "games"));
        if game && v["bIsIncompleteInstall"] != true && (main.is_empty() || main == app) {
            add(Id { space: str_of(&v, "CatalogNamespace"), item: str_of(&v, "CatalogItemId"), app }, &str_of(&v, "InstallLocation"), str_of(&v, "DisplayName"), v["InstallSize"].as_u64().unwrap_or(0));
        }
    }
    out
}

/// The folder of the account that used the launcher last, and its library. Other accounts on this PC are left out.
fn account(d: &Dirs) -> Option<(PathBuf, Vec<Value>)> {
    let mut all: Vec<_> = d.new.iter().flat_map(|r| list(&r.join("cache/prod/account"))).filter_map(|a| Some((a.join(LIBRARY).metadata().ok()?.modified().ok()?, a))).collect();
    all.sort();
    all.into_iter().rev().find_map(|(_, a)| Some((json(&a.join(LIBRARY))?["items"].as_array()?.clone(), a))).map(|(l, a)| (a, l))
}

/// The older launcher's catalogue is JSON, written in base64.
fn old_catalog(root: &Path) -> Vec<Value> {
    let raw = std::fs::read(root.join("Catalog/catcache.bin")).unwrap_or_default();
    match serde_json::from_slice(&base64(&raw)) {
        Ok(Value::Array(a)) => a,
        _ => vec![],
    }
}

/// Every game the launcher lists, installed or not.
pub fn scan(d: &Dirs) -> Vec<Found> {
    let old: Vec<Value> = d.old.iter().flat_map(|r| old_catalog(r)).collect();
    let mut cat: Catalog = old.iter().map(|v| (str_of(v, "id"), v.clone())).collect();
    for r in &d.new {
        if let Some(Value::Object(m)) = json(&r.join(CATALOG)).map(|mut v| v["items"].take()) {
            cat.extend(m.into_iter().map(|(k, mut v)| (k, v["item"].take())));
        }
    }
    let mut out = installed(d, &cat);
    let mut own = |id: Id, name: String| {
        let known = cat.get(&id.item);
        if !is_game(known, &id.app) || out.iter().any(|g| g.id == id.app) {
            return;
        }
        let mut g = Found { src: "epic", launch: id.link(), id: id.app, name, ..Default::default() };
        describe(&mut g, known);
        if !g.name.is_empty() {
            out.push(g);
        }
    };
    let me = account(d);
    match &me {
        Some((_, items)) if !items.is_empty() => {
            for v in items.iter().filter(|v| v["owned"] != false && v["recordType"].as_str().map_or(true, |t| t == "APPLICATION")) {
                let a = &v["appId"];
                own(Id { space: str_of(a, "namespaceId"), item: str_of(a, "itemId"), app: str_of(a, "appName") }, str_of(v, "title"));
            }
        }
        _ => {
            for v in &old {
                own(Id { space: str_of(v, "namespace"), item: str_of(v, "id"), app: str_of(&v["releaseInfo"][0], "appId") }, str_of(v, "title"));
            }
        }
    }
    if let Some((dir, _)) = &me {
        for v in json(&dir.join(PLAYED)).and_then(|v| v["items"].as_array().cloned()).unwrap_or_default() {
            if let (Some(g), Some(secs)) = (out.iter_mut().find(|g| v["artifactId"] == *g.id), v["totalTime"].as_u64()) {
                g.minutes = Some(secs / 60);
            }
        }
        let who = dir.file_name().unwrap_or_default().to_string_lossy().to_string();
        for v in d.new.iter().filter_map(|r| json(&r.join("last-played.json"))) {
            for (id, at) in v[&who].as_object().into_iter().flatten() {
                let app = id.rsplit(':').next().unwrap_or_default();
                if let Some(g) = out.iter_mut().find(|g| g.id == app) {
                    g.last = g.last.max(at.as_str().and_then(unix).unwrap_or(0));
                }
            }
        }
    }
    out
}

/// Seconds since 1970 of a time such as 2026-12-24T21:05:09.123Z.
pub fn unix(t: &str) -> Option<u64> {
    let n = |a: usize, b: usize| t.get(a..b)?.parse::<i64>().ok();
    let (y, m, d) = (n(0, 4)?, n(5, 7)?, n(8, 10)?);
    // days from the civil calendar, with years that start in March
    let y = if m < 3 { y - 1 } else { y };
    let days = 365 * y + y / 4 - y / 100 + y / 400 + (153 * ((m + 9) % 12) + 2) / 5 + d - 1 - 719_468;
    u64::try_from(days * 86_400 + n(11, 13)? * 3600 + n(14, 16)? * 60 + n(17, 19)?).ok()
}

pub fn base64(t: &[u8]) -> Vec<u8> {
    let (mut out, mut acc, mut bits) = (Vec::with_capacity(t.len() / 4 * 3), 0u32, 0);
    for c in t {
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => continue,
        };
        acc = (acc << 6) | v as u32;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits) as u8);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    fn old(t: &Tmp) -> Dirs {
        Dirs { old: vec![t.0.clone()], ..Default::default() }
    }

    #[test]
    fn older_launcher_skips_add_ons_and_half_downloads() {
        let t = Tmp::new("epic");
        t.put("Manifests/a.item", r#"{"AppName":"Jaguar","MainGameAppName":"Jaguar","DisplayName":"Alan Wake 2","InstallLocation":"D:/Epic/AlanWake2","InstallSize":88,"CatalogNamespace":"ns","CatalogItemId":"it","AppCategories":["public","games"]}"#);
        t.put("Manifests/b.item", r#"{"AppName":"Dlc","MainGameAppName":"Jaguar","DisplayName":"Night Springs","InstallLocation":"D:/x","AppCategories":["games"]}"#);
        t.put("Manifests/c.item", r#"{"AppName":"X","DisplayName":"Half","InstallLocation":"D:/x","bIsIncompleteInstall":true,"AppCategories":["games"]}"#);
        t.put("Manifests/d.item", r#"{"AppName":"UE","DisplayName":"Unreal Engine","InstallLocation":"D:/x","AppCategories":["engines"]}"#);
        t.put("Manifests/e.item", "not json");
        let a = scan(&old(&t));
        assert_eq!(a.len(), 1);
        assert_eq!((a[0].path.as_str(), a[0].size), (r"D:\Epic\AlanWake2", 88));
        assert_eq!(a[0].launch, "com.epicgames.launcher://apps/ns%3Ait%3AJaguar?action=launch&silent=true");
    }

    #[test]
    fn older_launcher_lists_what_is_owned_and_not_installed() {
        let t = Tmp::new("owned");
        // three catalogue items: a game, its add-on, and an engine tool
        let json = r#"[{"id":"i1","namespace":"n","title":"Control","categories":[{"path":"games"}],"releaseInfo":[{"appId":"Calluna"}],"keyImages":[{"type":"DieselGameBoxTall","url":"https://cdn/x.jpg"}]},{"id":"i2","title":"DLC","categories":[{"path":"games"}],"mainGameItem":{"id":"i1"},"releaseInfo":[{"appId":"D"}]},{"id":"i3","title":"Tool","categories":[{"path":"engines"}],"releaseInfo":[{"appId":"E"}]}]"#;
        let abc = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        let code: Vec<u8> = json.as_bytes().chunks(3).flat_map(|c| {
            let n = c.iter().enumerate().fold(0u32, |a, (i, b)| a | (*b as u32) << (16 - 8 * i));
            (0..=c.len()).map(move |i| abc[(n >> (18 - 6 * i) & 63) as usize]).collect::<Vec<_>>()
        }).collect();
        t.put("Catalog/catcache.bin", code);
        let a = scan(&old(&t));
        assert_eq!(a.iter().map(|g| (g.name.as_str(), g.installed, g.cover.as_str())).collect::<Vec<_>>(), [("Control", false, "https://cdn/x.jpg")]);
    }

    #[test]
    fn new_launcher_gives_the_library_the_installs_and_the_hours() {
        let t = Tmp::new("eglv2");
        let game = t.put("Games/Hades/Hades.exe", vec![0; 700]).parent().unwrap().to_string_lossy().replace('\\', "/");
        let row = |id: &str, app: &str, more: &str| format!(r#"{{"installationId":"{id}","complete":true,"dir":"{game}","namespace":"ns","itemId":"i-{app}","artifactId":"{app}"{more}}}"#);
        t.put("installations.jsonl", [r#"{"version":1,"entries":4}"#.into(), row("1", "Min", ""), row("2", "Gone", ""), row("3", "MinDlc", r#","parentInstallationId":"1""#), row("4", "UE_5.8", ""), r#"{"installationId":"2","deleted":true}"#.into(), "cut off {".into()].join("\n"));
        let item = |app: &str, title: &str, more: &str| format!(r#""i-{app}":{{"item":{{"title":"{title}","categories":[{{"path":"public"}},{{"path":"games"}}],"keyImages":[{{"type":"DieselGameBoxTall","url":"https://cdn/{app}.jpg"}}]{more}}}}}"#);
        t.put("cache/prod/catalog-cache.json", format!(r#"{{"schemaVersion":1,"items":{{{},{},{},{}}}}}"#, item("Min", "Hades", ""), item("Sugar", "Celeste", r#","mainGameItem":null"#), item("Extra", "Hades Soundtrack", r#","mainGameItem":{"id":"i-Min"}"#), item("Phone", "Celeste", r#","releaseInfo":[{"appId":"Phone","platform":["Android"]}]"#)));
        let own = |app: &str, title: &str, owned: bool| format!(r#"{{"appId":{{"namespaceId":"ns","itemId":"i-{app}","appName":"{app}"}},"recordType":"APPLICATION","title":"{title}","owned":{owned}}}"#);
        t.put("cache/prod/account/me/library-cache.json", format!(r#"{{"items":[{}],"schemaVersion":3}}"#, [own("Min", "Hades", true), own("Sugar", "Celeste", true), own("Extra", "x", true), own("Phone", "Celeste", true), own("New", "Not in the catalogue", true), own("No", "Refunded", false)].join(",")));
        t.put("cache/prod/account/me/playtime-cache.json", r#"{"items":[{"artifactId":"Min","totalTime":7260}]}"#);
        t.put("last-played.json", r#"{"me":{"ns:i-Min:Min":"2026-12-24T21:05:09.123456789Z"}}"#);
        let a = scan(&Dirs { new: vec![t.0.clone()], ..Default::default() });
        assert_eq!(a.iter().map(|g| (g.name.as_str(), g.installed, g.size, g.minutes)).collect::<Vec<_>>(), [("Hades", true, 700, Some(121)), ("Celeste", false, 0, None), ("Not in the catalogue", false, 0, None)]);
        assert_eq!(a[0].last, 1_798_146_309);
        assert_eq!(a[1].cover, "https://cdn/Sugar.jpg");
        assert_eq!(a[1].launch, "com.epicgames.launcher://apps/ns%3Ai-Sugar%3ASugar?action=launch&silent=true");
    }

    #[test]
    fn online_services_note_installs_of_either_launcher() {
        let t = Tmp::new("egi");
        let game = t.put("Games/Sifu/Sifu.exe", "x").parent().unwrap().to_string_lossy().replace('\\', "/");
        t.put("egi/a.egi", format!(r#"{{"v4":{{"state":"Installed","dir":"{game}","sandboxId":"s","itemId":"i","artifactId":"App","manifestData":{{"buildSize":42}}}}}}"#));
        t.put("egi/b.egi", format!(r#"{{"v4":{{"state":"Installing","dir":"{game}","artifactId":"Half"}}}}"#));
        let a = scan(&Dirs { eos: vec![t.0.join("egi")], ..Default::default() });
        assert_eq!(a.iter().map(|g| (g.name.as_str(), g.size)).collect::<Vec<_>>(), [("Sifu", 42)]);
    }
}

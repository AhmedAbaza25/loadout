//! The other launchers, read from what they leave on this PC.

use crate::epic;
use crate::found::{known_size, json, list, main_exe, str_of, text, Found};
use serde_json::Value;
use std::path::{Path, PathBuf};

/// The value of `name="..."` in one XML element. Enough for the small files the Xbox app writes.
#[cfg_attr(not(windows), allow(dead_code))]
fn attr(xml: &str, tag: &str, name: &str) -> String {
    let Some(at) = xml.find(&format!("<{tag}")) else { return String::new() };
    let el = &xml[at..xml[at..].find('>').map_or(xml.len(), |e| at + e)];
    let key = format!("{name}=\"");
    let Some(i) = el.find(&key) else { return String::new() };
    let v = &el[i + key.len()..];
    v[..v.find('"').unwrap_or(v.len())].replace("&amp;", "&").replace("&apos;", "'").replace("&quot;", "\"")
}

/// Windows names a package after its publisher with 13 letters made from a hash of it.
#[cfg_attr(not(windows), allow(dead_code))]
fn publisher_id(publisher: &str) -> String {
    use sha2::{Digest, Sha256};
    let mut h = Sha256::new();
    for u in publisher.encode_utf16() {
        h.update(u.to_le_bytes());
    }
    let n = u64::from_be_bytes(h.finalize()[..8].try_into().unwrap()) as u128;
    let bits = n << 1; // 65 bits, five for each letter
    (0..13).rev().map(|i| b"0123456789abcdefghjkmnpqrstvwxyz"[(bits >> (i * 5) & 31) as usize] as char).collect()
}

/// The package as Windows knows it: its family name, and the folder it runs from.
#[cfg(windows)]
fn package(name: &str) -> Option<(String, String)> {
    use winreg::{enums::*, RegKey};
    let all = RegKey::predef(HKEY_CURRENT_USER).open_subkey(r"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages").ok()?;
    let start = format!("{}_", name.to_lowercase());
    let full = all.enum_keys().flatten().filter(|k| k.to_lowercase().starts_with(&start)).last()?;
    let publisher = full.rsplit('_').next()?;
    let root = all.open_subkey(&full).ok().and_then(|k| k.get_value::<String, _>("PackageRootFolder").ok()).unwrap_or_default();
    Some((format!("{name}_{publisher}"), root))
}

#[cfg(not(windows))]
fn package(_: &str) -> Option<(String, String)> {
    None
}

/// Each drive with Xbox games has a small file that names their folder.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn xbox(drives: &[PathBuf]) -> Vec<Found> {
    let mut out = Vec::new();
    for d in drives {
        let named = std::fs::read(d.join(".GamingRoot")).ok().filter(|b| b.len() > 8).map(|b| {
            let u: Vec<u16> = b[8..].chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).take_while(|c| *c != 0).collect();
            d.join(String::from_utf16_lossy(&u).trim_start_matches(['\\', '/']))
        });
        for p in list(&named.unwrap_or_else(|| d.join("XboxGames"))) {
            let content = p.join("Content");
            let Some(xml) = text(&content.join("MicrosoftGame.config")) else { continue };
            let title = attr(&xml, "ShellVisuals", "DefaultDisplayName");
            let folder = p.file_name().unwrap_or_default().to_string_lossy().to_string();
            let id = attr(&xml, "Identity", "Name");
            // what Windows itself recorded for this package beats what the game's files claim
            let manifest = text(&content.join("appxmanifest.xml")).unwrap_or_default();
            let app = [attr(&manifest, "Application ", "Id"), attr(&xml, "Executable ", "Id")].into_iter().find(|a| !a.is_empty()).unwrap_or_else(|| "Game".into());
            let publisher = [attr(&manifest, "Identity", "Publisher"), attr(&xml, "Identity", "Publisher")].into_iter().find(|a| !a.is_empty()).unwrap_or_default();
            let (family, root) = package(&id).unwrap_or_else(|| (format!("{id}_{}", publisher_id(&publisher)), String::new()));
            let pid = xml.split_once("<StoreId>").and_then(|(_, r)| r.split_once('<')).map(|(v, _)| v.trim().to_string()).unwrap_or_default();
            out.push(Found {
                src: "xbox",
                name: if title.is_empty() || title.starts_with("ms-resource") { folder } else { title },
                installed: true,
                size: known_size(&content),
                path: content.to_string_lossy().into(),
                launch: format!("shell:AppsFolder\\{family}!{app}"),
                alt: root,
                pid,
                id,
                ..Default::default()
            });
        }
    }
    out
}

/// Riot keeps a short settings file for each game.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn riot(data: &Path) -> Vec<Found> {
    let client = json(&data.join("RiotClientInstalls.json")).map(|v| str_of(&v, "rc_default")).unwrap_or_default();
    let names = [("league_of_legends", "League of Legends"), ("valorant", "VALORANT"), ("bacon", "Legends of Runeterra"), ("lion", "2XKO")];
    list(&data.join("Metadata"))
        .iter()
        .filter_map(|d| {
            let full = d.file_name()?.to_string_lossy().to_string();
            let (product, line) = full.split_once('.')?;
            let name = names.iter().find(|n| n.0 == product)?.1;
            let y = text(&d.join(format!("{full}.product_settings.yaml")))?;
            let path = y.lines().find_map(|l| l.trim().strip_prefix("product_install_full_path:"))?.trim().trim_matches('"').replace('/', "\\");
            Path::new(&path).is_dir().then(|| Found {
                src: "riot",
                id: product.into(),
                name: name.into(),
                installed: true,
                size: known_size(Path::new(&path)),
                launch: format!("{client}|--launch-product={product} --launch-patchline={line}"),
                path,
                ..Default::default()
            })
        })
        .collect()
}

/// itch keeps a packed receipt inside each game's folder.
pub fn itch(apps: &Path) -> Vec<Found> {
    list(apps)
        .iter()
        .filter_map(|d| {
            let f = std::fs::File::open(d.join(".itch/receipt.json.gz")).ok()?;
            let v: Value = serde_json::from_reader(flate2::read::GzDecoder::new(f)).ok()?;
            Some(Found {
                src: "itch",
                id: v["game"]["id"].to_string(),
                name: str_of(&v["game"], "title"),
                installed: true,
                path: d.to_string_lossy().into(),
                size: known_size(d),
                launch: main_exe(d).map(|p| p.to_string_lossy().into()).unwrap_or_default(),
                cover: str_of(&v["game"], "coverUrl"),
                ..Default::default()
            })
        })
        .collect()
}

/// The sheet that EA's installer leaves in every game: its English title, and its number in the store.
#[cfg_attr(not(windows), allow(dead_code))]
fn ea_sheet(dir: &Path) -> Option<(String, String)> {
    let xml = text(&dir.join("__Installer/installerdata.xml"))?;
    let inside = |tag: &str, from: usize| -> Option<String> {
        let at = from + xml[from..].find(&format!("<{tag}"))?;
        let open = at + xml[at..].find('>')? + 1;
        Some(xml[open..open + xml[open..].find('<')?].trim().replace("&amp;", "&").replace("&apos;", "'").replace(['™', '®'], ""))
    };
    let english = xml.match_indices("<gameTitle ").find(|(i, _)| xml[*i..].split('>').next().is_some_and(|t| t.contains("en_US"))).map_or(0, |(i, _)| i);
    Some((inside("gameTitle ", english).unwrap_or_default(), inside("contentID>", 0).unwrap_or_default()))
}

/// Heroic plays Epic and GOG games on Linux.
#[cfg_attr(windows, allow(dead_code))]
pub fn heroic(config: &Path) -> Vec<Found> {
    let mut out = Vec::new();
    if let Some(Value::Object(m)) = json(&config.join("legendaryConfig/legendary/installed.json")) {
        for (id, v) in m.iter().filter(|(_, v)| v["is_dlc"] != true) {
            out.push(Found {
                src: "epic",
                id: id.clone(),
                name: str_of(v, "title"),
                installed: true,
                path: str_of(v, "install_path"),
                size: v["install_size"].as_u64().unwrap_or(0),
                launch: format!("heroic://launch/legendary/{id}"),
                ..Default::default()
            });
        }
    }
    let titles = json(&config.join("store_cache/gog_library.json")).unwrap_or_default();
    for v in json(&config.join("gog_store/installed.json")).and_then(|v| v["installed"].as_array().cloned()).unwrap_or_default() {
        let id = str_of(&v, "appName");
        let path = str_of(&v, "install_path");
        let title = titles["games"].as_array().and_then(|a| a.iter().find(|g| g["app_name"] == *id)).map(|g| str_of(g, "title"));
        let folder = Path::new(&path).file_name().unwrap_or_default().to_string_lossy().to_string();
        out.push(Found { src: "gog", launch: format!("heroic://launch/gog/{id}"), size: known_size(Path::new(&path)), name: title.unwrap_or(folder), installed: v["is_dlc"] != true, id, path, ..Default::default() });
    }
    out.retain(|g| g.installed && !g.name.is_empty());
    out
}

#[cfg(windows)]
mod registry {
    use super::*;
    use winreg::{enums::*, RegKey};

    fn subkeys(hive: isize, path: &str) -> Vec<(String, RegKey)> {
        let Ok(k) = RegKey::predef(hive as _).open_subkey(path) else { return vec![] };
        k.enum_keys().flatten().filter_map(|n| k.open_subkey(&n).ok().map(|s| (n, s))).collect()
    }
    fn s(k: &RegKey, n: &str) -> String {
        k.get_value::<String, _>(n).unwrap_or_default().trim_matches('"').to_string()
    }

    pub fn gog() -> Vec<Found> {
        subkeys(HKEY_LOCAL_MACHINE as _, r"SOFTWARE\WOW6432Node\GOG.com\Games")
            .into_iter()
            .filter(|(_, k)| s(k, "dependsOn").is_empty() && Path::new(&s(k, "path")).is_dir())
            .map(|(id, k)| Found {
                src: "gog",
                name: s(&k, "gameName"),
                installed: true,
                size: known_size(Path::new(&s(&k, "path"))),
                path: s(&k, "path"),
                launch: s(&k, "exe"),
                id,
                ..Default::default()
            })
            .collect()
    }

    struct Entry {
        key: String,
        name: String,
        dir: String,
        un: String,
        kb: u64,
    }

    /// The list behind "Installed apps" in Windows Settings.
    fn installed_apps() -> Vec<Entry> {
        const P: &str = r"Microsoft\Windows\CurrentVersion\Uninstall";
        [(HKEY_LOCAL_MACHINE, format!(r"SOFTWARE\WOW6432Node\{P}")), (HKEY_LOCAL_MACHINE, format!(r"SOFTWARE\{P}")), (HKEY_CURRENT_USER, format!(r"SOFTWARE\{P}"))]
            .iter()
            .flat_map(|(h, p)| subkeys(*h as _, p))
            .map(|(key, k)| Entry {
                key,
                name: s(&k, "DisplayName"),
                dir: s(&k, "InstallLocation").replace('/', "\\").trim_end_matches('\\').to_string(),
                un: s(&k, "UninstallString"),
                kb: k.get_value::<u32, _>("EstimatedSize").unwrap_or(0) as u64,
            })
            .filter(|e| !e.name.is_empty() && e.dir.len() > 3 && Path::new(&e.dir).is_dir())
            .collect()
    }

    /// A game that Steam installed may also register with its maker's launcher. It is Steam's.
    fn of_steam(dir: &str) -> bool {
        dir.to_lowercase().contains(r"\steamapps\")
    }
    fn windows_path(p: &str) -> String {
        p.replace('/', "\\").trim_end_matches('\\').to_string()
    }

    /// Ubisoft Connect lists each installed game by its number.
    fn ubisoft(apps: &[Entry]) -> Vec<Found> {
        [r"SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs", r"SOFTWARE\Ubisoft\Launcher\Installs"]
            .iter()
            .flat_map(|p| subkeys(HKEY_LOCAL_MACHINE as _, p))
            .filter_map(|(id, k)| {
                let path = windows_path(&s(&k, "InstallDir"));
                let dir = Path::new(&path);
                if path.len() < 4 || !dir.is_dir() || of_steam(&path) {
                    return None;
                }
                let name = apps.iter().find(|e| e.key == format!("Uplay Install {id}")).map(|e| e.name.clone()).unwrap_or_else(|| dir.file_name().unwrap_or_default().to_string_lossy().into());
                Some(Found { src: "ubisoft", launch: format!("uplay://launch/{id}/0"), size: known_size(dir), installed: true, name, id, path, ..Default::default() })
            })
            .collect()
    }

    /// Every folder that may hold an EA game, checked by the sheet EA's installer leaves in it.
    fn ea(apps: &[Entry], drives: &[PathBuf]) -> Vec<Found> {
        let mut dirs: Vec<PathBuf> = apps.iter().map(|e| PathBuf::from(&e.dir)).collect();
        for maker in ["EA Games", "Origin Games", "Electronic Arts", "Respawn", "BioWare", "Criterion Games"] {
            for p in [format!(r"SOFTWARE\WOW6432Node\{maker}"), format!(r"SOFTWARE\{maker}")] {
                for (_, k) in subkeys(HKEY_LOCAL_MACHINE as _, &p) {
                    dirs.extend(["Install Dir", "InstallDir"].iter().map(|n| PathBuf::from(windows_path(&s(&k, n)))));
                }
            }
        }
        for d in drives {
            for p in [r"Program Files\EA Games", r"Program Files (x86)\EA Games", "EA Games", r"Program Files (x86)\Origin Games", "Origin Games"] {
                dirs.extend(list(&d.join(p)));
            }
        }
        let mut out: Vec<Found> = Vec::new();
        for dir in dirs {
            let path = windows_path(&dir.to_string_lossy());
            if path.len() < 4 || of_steam(&path) || out.iter().any(|g| g.path.eq_ignore_ascii_case(&path)) {
                continue;
            }
            let Some((title, id)) = ea_sheet(&dir) else { continue };
            let folder = dir.file_name().unwrap_or_default().to_string_lossy().to_string();
            let launch = main_exe(&dir).map(|p| p.to_string_lossy().to_string()).unwrap_or_else(|| format!("origin2://game/launch?offerIds={id}"));
            out.push(Found { src: "ea", name: if title.is_empty() { folder.clone() } else { title }, id: if id.is_empty() { folder } else { id }, size: known_size(&dir), installed: true, launch, path, ..Default::default() });
        }
        out
    }

    pub fn others(drives: &[PathBuf]) -> Vec<Found> {
        let apps = installed_apps();
        let mut dirs: Vec<PathBuf> = [r"SOFTWARE\WOW6432Node\Ubisoft\Launcher", r"SOFTWARE\Ubisoft\Launcher"].iter().filter_map(|p| RegKey::predef(HKEY_LOCAL_MACHINE).open_subkey(p).ok()).map(|k| s(&k, "InstallDir")).filter(|d| d.len() > 3).map(PathBuf::from).collect();
        dirs.extend(std::env::var_os("LOCALAPPDATA").map(|d| PathBuf::from(d).join("Ubisoft Game Launcher")));
        let mut out = crate::ubisoft::join(ubisoft(&apps), crate::ubisoft::library(&dirs));
        out.extend(ea(&apps, drives));
        for e in &apps {
            let un = e.un.to_lowercase();
            let after = |mark: &str| un.find(mark).map(|i| un[i + mark.len()..].split([' ', '"']).next().unwrap_or("").to_string()).unwrap_or_default();
            let (src, id) = if un.contains("blizzard uninstaller") {
                ("battlenet", after("--uid="))
            } else if un.contains("rockstar games") && un.contains("uninstall=") {
                ("rockstar", after("uninstall="))
            } else {
                continue;
            };
            if matches!(id.as_str(), "" | "battle.net" | "launcher" | "socialclub") || of_steam(&e.dir) || out.iter().any(|g| g.path.eq_ignore_ascii_case(&e.dir)) {
                continue;
            }
            // Battle.net starts its own games, see battlenet.rs
            let launch = if src == "battlenet" { String::new() } else { main_exe(Path::new(&e.dir)).map(|p| p.to_string_lossy().to_string()).unwrap_or_default() };
            let size = if e.kb > 0 { e.kb * 1024 } else { known_size(Path::new(&e.dir)) };
            out.push(Found { src, id, launch, size, name: e.name.clone(), installed: true, path: e.dir.clone(), ..Default::default() });
        }
        out
    }

    /// The program of each launcher. What an old installation left in the registry does not count: the file itself must be there.
    pub fn here() -> Vec<(&'static str, String)> {
        let read = |p: &str, n: &str| {
            [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER]
                .iter()
                .flat_map(|h| [format!(r"SOFTWARE\WOW6432Node\{p}"), format!(r"SOFTWARE\{p}")].map(|p| RegKey::predef(*h).open_subkey(p)))
                .flatten()
                .map(|k| s(&k, n))
                .find(|v| !v.is_empty())
                .unwrap_or_default()
        };
        // the program Windows opens for a link of this launcher
        let link = |name: &str| {
            let c = RegKey::predef(HKEY_CLASSES_ROOT).open_subkey(format!(r"{name}\shell\open\command")).and_then(|k| k.get_value::<String, _>("")).unwrap_or_default();
            match c.strip_prefix('"') {
                Some(r) => r.split('"').next().unwrap_or("").to_string(),
                None => c.to_ascii_lowercase().find(".exe").map(|i| c[..i + 4].to_string()).unwrap_or_default(),
            }
        };
        let within = |dir: String, file: &str| if dir.is_empty() { dir } else { Path::new(&dir).join(file).to_string_lossy().to_string() };
        let programs = |p: &str| ["ProgramFiles", "ProgramFiles(x86)"].iter().filter_map(|v| std::env::var(v).ok()).map(|d| format!(r"{d}\{p}")).find(|p| Path::new(p).is_file()).unwrap_or_default();
        let ubisoft = read(r"Ubisoft\Launcher", "InstallDir");
        let galaxy = r"GOG.com\GalaxyClient";
        let all = [
            ("epic", vec![link("com.epicgames.launcher"), programs(r"Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe"), programs(r"Epic Games\Launcher\Portal\Binaries\Win32\EpicGamesLauncher.exe")]),
            ("gog", vec![within(read(&format!(r"{galaxy}\paths"), "client"), "GalaxyClient.exe"), link("goggalaxy"), programs(r"GOG Galaxy\GalaxyClient.exe")]),
            ("ubisoft", vec![within(ubisoft.clone(), "UbisoftConnect.exe"), within(ubisoft, "upc.exe"), link("uplay"), programs(r"Ubisoft\Ubisoft Game Launcher\UbisoftConnect.exe")]),
            ("ea", vec![read(r"Electronic Arts\EA Desktop", "DesktopAppPath"), read(r"Electronic Arts\EA Desktop", "ClientPath"), programs(r"Electronic Arts\EA Desktop\EA Desktop\EADesktop.exe"), link("link2ea"), link("origin2"), read("Origin", "ClientPath")]),
            ("battlenet", vec![within(read(r"Microsoft\Windows\CurrentVersion\Uninstall\Battle.net", "InstallLocation"), "Battle.net.exe"), link("battlenet"), programs(r"Battle.net\Battle.net.exe")]),
            ("rockstar", vec![within(read(r"Rockstar Games\Launcher", "InstallFolder"), "Launcher.exe"), programs(r"Rockstar Games\Launcher\Launcher.exe")]),
        ];
        let mut out: Vec<(&'static str, String)> = all.into_iter().filter_map(|(k, v)| v.into_iter().find(|p| Path::new(p).is_file()).map(|p| (k, p))).collect();
        // GOG's games run without its launcher
        if !out.iter().any(|x| x.0 == "gog") && !gog().is_empty() {
            out.push(("gog", String::new()));
        }
        out
    }
}

#[cfg_attr(not(windows), allow(dead_code))]
pub struct Places {
    pub drives: Vec<PathBuf>,
}

/// Which launchers are on this PC and where their program is, whether or not they have games.
pub fn here(p: &Places) -> Vec<(&'static str, String)> {
    let shown = |p: PathBuf| p.to_string_lossy().to_string();
    let mut a: Vec<(&'static str, String)> = crate::steam::root().map(|r| ("steam", if cfg!(windows) { r.to_string_lossy().replace('/', "\\") } else { shown(r) })).into_iter().collect();
    #[cfg(windows)]
    {
        a.extend(registry::here());
        let var = |n: &str| PathBuf::from(std::env::var_os(n).unwrap_or_default());
        let (data, roam, local) = (var("ProgramData"), var("APPDATA"), var("LOCALAPPDATA"));
        if !a.iter().any(|x| x.0 == "epic") && epic::Dirs::here().any() {
            a.push(("epic", String::new()));
        }
        if p.drives.iter().any(|d| d.join(".GamingRoot").is_file() || d.join("XboxGames").is_dir()) || local.join("Packages/Microsoft.GamingApp_8wekyb3d8bbwe").is_dir() {
            a.push(("xbox", String::new()));
        }
        if let Some(c) = json(&data.join("Riot Games/RiotClientInstalls.json")).map(|v| str_of(&v, "rc_default").replace('/', "\\")).filter(|c| Path::new(c).is_file()) {
            a.push(("riot", c));
        }
        if let Some(c) = list(&local.join("itch")).into_iter().map(|d| d.join("itch.exe")).find(|f| f.is_file()) {
            a.push(("itch", shown(c)));
        } else if !list(&roam.join("itch/apps")).is_empty() {
            a.push(("itch", String::new()));
        }
    }
    #[cfg(not(windows))]
    {
        let _ = p;
        let home = PathBuf::from(std::env::var_os("HOME").unwrap_or_default());
        if let Some(d) = heroic_dir() {
            a.extend([("epic", shown(d.clone())), ("gog", shown(d))]);
        }
        if home.join(".config/itch").is_dir() {
            a.push(("itch", String::new()));
        }
    }
    a
}

#[cfg(not(windows))]
pub fn heroic_dir() -> Option<PathBuf> {
    let home = PathBuf::from(std::env::var_os("HOME")?);
    [".config/heroic", ".var/app/com.heroicgameslauncher.hgl/config/heroic"].iter().map(|p| home.join(p)).find(|p| p.is_dir())
}

/// Games of the launchers the owner connected, Steam aside.
pub fn scan(want: &[String], p: &Places) -> Vec<Found> {
    let mut out = Vec::new();
    #[cfg(windows)]
    {
        let data = PathBuf::from(std::env::var_os("ProgramData").unwrap_or_default());
        let roam = PathBuf::from(std::env::var_os("APPDATA").unwrap_or_default());
        out.extend(epic::scan(&epic::Dirs::here()));
        out.extend(crate::galaxy::join(registry::gog(), crate::galaxy::read(&data.join("GOG.com/Galaxy/storage/galaxy-2.0.db"))));
        out.extend(xbox(&p.drives));
        out.extend(riot(&data.join("Riot Games")));
        out.extend(itch(&roam.join("itch/apps")));
        let (blizzard, others): (Vec<_>, Vec<_>) = registry::others(&p.drives).into_iter().partition(|g| g.src == "battlenet");
        let [db, config] = crate::battlenet::files();
        let exe = registry::here().into_iter().find(|x| x.0 == "battlenet").map(|x| x.1).unwrap_or_default();
        let blizzard = crate::battlenet::join(blizzard, &db, &config, &exe);
        // a game bought on Epic that opens its maker's launcher is Epic's
        for g in others.into_iter().chain(blizzard) {
            if g.path.is_empty() || !out.iter().any(|x: &Found| x.installed && x.path.eq_ignore_ascii_case(&g.path)) {
                out.push(g);
            }
        }
    }
    #[cfg(not(windows))]
    {
        let _ = p;
        if let Some(d) = heroic_dir() {
            out.extend(heroic(&d));
        }
        // Epic has a launcher for Linux too. A game that both list is Heroic's
        for g in epic::scan(&epic::Dirs::here()) {
            if !out.iter().any(|x: &Found| x.src == g.src && x.id == g.id) {
                out.push(g);
            }
        }
        out.extend(itch(&PathBuf::from(std::env::var_os("HOME").unwrap_or_default()).join(".config/itch/apps")));
    }
    out.retain(|g| want.iter().any(|w| w == g.src));
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    #[test]
    fn package_family_name_matches_windows() {
        // Microsoft's own publisher line always gives this well known ending
        assert_eq!(publisher_id("CN=Microsoft Corporation, O=Microsoft Corporation, L=Redmond, S=Washington, C=US"), "8wekyb3d8bbwe");
    }

    #[test]
    fn xbox_reads_the_folder_that_the_drive_names() {
        let t = Tmp::new("xbox");
        let mut root = b"RGBX\x01\0\0\0".to_vec();
        root.extend("Games\0".encode_utf16().flat_map(|c| c.to_le_bytes()));
        t.put(".GamingRoot", root);
        t.put("Games/Forza Horizon 5/Content/MicrosoftGame.config", r#"<?xml version="1.0"?><Game configVersion="1"><Identity Name="Microsoft.624F8B84B80" Publisher="CN=Microsoft Corporation, O=Microsoft Corporation, L=Redmond, S=Washington, C=US" Version="3"/><ExecutableList><Executable Name="ForzaHorizon5.exe" Id="App"/></ExecutableList><ShellVisuals DefaultDisplayName="Forza Horizon 5" StoreLogo="x"/></Game>"#);
        let a = xbox(&[t.0.clone()]);
        assert_eq!(a[0].name, "Forza Horizon 5");
        assert_eq!(a[0].launch, r"shell:AppsFolder\Microsoft.624F8B84B80_8wekyb3d8bbwe!App");
    }

    #[test]
    fn heroic_reads_epic_and_gog() {
        let t = Tmp::new("heroic");
        t.put("legendaryConfig/legendary/installed.json", r#"{"Sugar":{"title":"Celeste","install_path":"/g/Celeste","install_size":9,"is_dlc":false}}"#);
        t.put("gog_store/installed.json", r#"{"installed":[{"appName":"1","install_path":"/g/The Witcher 3","is_dlc":false}]}"#);
        t.put("store_cache/gog_library.json", r#"{"games":[{"app_name":"1","title":"The Witcher 3: Wild Hunt"}]}"#);
        let a = heroic(&t.0);
        assert_eq!(a.iter().map(|g| (g.src, g.name.as_str())).collect::<Vec<_>>(), [("epic", "Celeste"), ("gog", "The Witcher 3: Wild Hunt")]);
    }

    #[test]
    fn ea_games_say_who_they_are() {
        let t = Tmp::new("ea");
        t.put("__Installer/installerdata.xml", r#"<DiPManifest version="4.0"><contentIDs><contentID>1035052</contentID></contentIDs><gameTitles><gameTitle locale="de_DE">Anders</gameTitle><gameTitle locale="en_US">It Takes Two™</gameTitle></gameTitles></DiPManifest>"#);
        assert_eq!(ea_sheet(&t.0), Some(("It Takes Two".into(), "1035052".into())));
    }
}

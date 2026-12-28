//! Steam, read from its own files on this PC. Nothing here needs a key or a sign-in.

use crate::found::{list, text, Found};
use crate::vdf::{parse_appinfo, parse_binary, parse_text, Node, Reader};
use serde::Serialize;
use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::SystemTime;

const TO_ACCOUNT: u64 = 76_561_197_960_265_728;

/// Steam's tag numbers, in the words this app uses.
pub const TAGS: [(u64, &str); 36] = [
    (19, "Action"), (9, "Strategy"), (122, "RPG"), (492, "Indie"), (21, "Adventure"), (1695, "Open world"), (1667, "Horror"),
    (1662, "Survival"), (1664, "Puzzle"), (1625, "Platformer"), (1628, "Metroidvania"), (1716, "Roguelike"), (3959, "Roguelike"),
    (1685, "Co-op"), (3843, "Co-op"), (1774, "Shooter"), (1663, "Shooter"), (699, "Racing"), (1742, "Story"), (3942, "Sci-fi"),
    (3834, "Exploration"), (4026, "Hard"), (29482, "Hard"), (1654, "Relaxing"), (87918, "Farming"), (1643, "Building"),
    (7332, "Building"), (4328, "Building"), (1693, "Classic"), (599, "Simulation"), (1743, "Fighting"), (701, "Sports"),
    (4231, "RPG"), (4434, "RPG"), (4474, "RPG"), (3978, "Horror"),
];

pub fn root() -> Option<PathBuf> {
    #[cfg(windows)]
    {
        use winreg::{enums::*, RegKey};
        let from = |hive, key: &str, value: &str| -> Option<PathBuf> {
            let p: String = RegKey::predef(hive).open_subkey(key).ok()?.get_value(value).ok()?;
            let p = PathBuf::from(p.replace('/', "\\"));
            p.join("steamapps").is_dir().then_some(p)
        };
        from(HKEY_CURRENT_USER, r"Software\Valve\Steam", "SteamPath")
            .or_else(|| from(HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Valve\Steam", "InstallPath"))
    }
    #[cfg(not(windows))]
    {
        let home = PathBuf::from(std::env::var_os("HOME")?);
        [".local/share/Steam", ".steam/steam", ".var/app/com.valvesoftware.Steam/.local/share/Steam", "snap/steam/common/.local/share/Steam"]
            .iter()
            .map(|p| home.join(p))
            .find(|p| p.join("steamapps").is_dir())
    }
}

#[derive(Debug, Default, Clone, Serialize)]
pub struct Account {
    pub id: String,
    pub name: String,
    #[serde(skip)]
    pub short: u64,
}

/// The account that signed in last.
pub fn account(root: &Path) -> Option<Account> {
    let n = parse_text(&text(&root.join("config/loginusers.vdf"))?);
    let users = n.get("users")?.items();
    let (id, u) = users.iter().max_by_key(|(_, u)| (u.num("MostRecent"), u.num("Timestamp")))?;
    Some(Account { id: id.clone(), name: u.text("PersonaName"), short: id.parse::<u64>().ok()?.checked_sub(TO_ACCOUNT)? })
}

pub fn libraries(root: &Path) -> Vec<PathBuf> {
    let mut a = vec![root.to_path_buf()];
    if let Some(t) = text(&root.join("steamapps/libraryfolders.vdf")) {
        for (_, v) in parse_text(&t).get("libraryfolders").map(|n| n.items().to_vec()).unwrap_or_default() {
            let p = match &v {
                Node::Text(s) => s.clone(),
                v => v.text("path"),
            };
            let p = PathBuf::from(p);
            if !p.as_os_str().is_empty() && !a.iter().any(|x| same(x, &p)) {
                a.push(p);
            }
        }
    }
    a
}

fn same(a: &Path, b: &Path) -> bool {
    let f = |p: &Path| p.to_string_lossy().replace('/', "\\").trim_end_matches('\\').to_lowercase();
    f(a) == f(b) || matches!((a.canonicalize(), b.canonicalize()), (Ok(x), Ok(y)) if x == y)
}

/// Pictures that Steam already saved. Its folder layout changed over the years, so names are looked up in each of them.
fn pictures(root: &Path, id: u32) -> [String; 3] {
    let base = root.join("appcache/librarycache");
    let own = base.join(id.to_string());
    let mut files = list(&own);
    for d in files.clone().iter().filter(|p| p.is_dir()) {
        files.extend(list(d));
    }
    let pick = |names: &[&str]| {
        names
            .iter()
            .find_map(|n| {
                files
                    .iter()
                    .find(|p| p.file_name().is_some_and(|f| f.eq_ignore_ascii_case(n)))
                    .cloned()
                    .or_else(|| Some(base.join(format!("{id}_{n}"))).filter(|p| p.is_file()))
            })
            .map(|p| p.to_string_lossy().into())
            .unwrap_or_default()
    };
    [pick(&["library_600x900.jpg", "library_capsule.jpg"]), pick(&["library_hero.jpg"]), pick(&["logo.png"])]
}

/// What tells a save of Steam's own from the save of a copy that is not on Steam: the games that the accounts on this PC
/// have there, and the accounts' own numbers, which many games use as the name of a folder.
pub fn mine(root: &Path) -> (std::collections::HashSet<u32>, Vec<String>) {
    let mut apps = std::collections::HashSet::new();
    let mut ids = vec![];
    for d in list(&root.join("userdata")) {
        let Some(short) = d.file_name().and_then(|n| n.to_str()).and_then(|n| n.parse::<u64>().ok()).filter(|n| *n > 0) else { continue };
        ids.extend([short.to_string(), (short + TO_ACCOUNT).to_string()]);
        let Some(t) = text(&d.join("config/localconfig.vdf")) else { continue };
        if let Some(a) = parse_text(&t).path(&["UserLocalConfigStore", "Software", "Valve", "Steam", "apps"]) {
            apps.extend(a.items().iter().filter_map(|(id, _)| id.parse::<u32>().ok()));
        }
    }
    for lib in libraries(root) {
        apps.extend(list(&lib.join("steamapps")).iter().filter_map(|f| f.file_name()?.to_str()?.strip_prefix("appmanifest_")?.strip_suffix(".acf")?.parse::<u32>().ok()));
    }
    (apps, ids)
}

/// What the files say, in numbers, for finding out why a game is missing.
pub fn seen(root: &Path) -> serde_json::Value {
    let me = account(root);
    let accounts: Vec<_> = list(&root.join("userdata"))
        .iter()
        .filter_map(|d| {
            let t = text(&d.join("config/localconfig.vdf"))?;
            let n = parse_text(&t);
            let apps = n.path(&["UserLocalConfigStore", "Software", "Valve", "Steam", "apps"]).map(|a| a.items().to_vec()).unwrap_or_default();
            let played: Vec<_> = apps.iter().filter(|(_, v)| v.num("Playtime") > 0 || v.num("LastPlayed") > 86_400).map(|(id, _)| id.clone()).collect();
            Some(serde_json::json!({ "in use": me.as_ref().is_some_and(|m| d.file_name().is_some_and(|f| f.to_string_lossy() == m.short.to_string())), "apps": apps.len(), "played": played }))
        })
        .collect();
    let info = std::fs::read(root.join("appcache/appinfo.vdf")).unwrap_or_default();
    serde_json::json!({ "accounts": accounts, "appinfo": { "size": info.len(), "format": info.first(), "read": parse_appinfo(&info, &|_| true).len() } })
}

/// What Steam's cache says about these games. The file can pass 100 MB, so it is read again only when it or the list changed.
fn described(file: &Path, ids: Vec<u32>) -> Arc<HashMap<u32, Node>> {
    type Last = (PathBuf, Option<SystemTime>, Vec<u32>, Arc<HashMap<u32, Node>>);
    static LAST: Mutex<Option<Last>> = Mutex::new(None);
    let changed = file.metadata().and_then(|m| m.modified()).ok();
    let mut last = LAST.lock().unwrap();
    if let Some((f, c, i, info)) = last.as_ref() {
        if f == file && *c == changed && *i == ids {
            return info.clone();
        }
    }
    let info = Arc::new(std::fs::read(file).map(|b| parse_appinfo(&b, &|id| ids.binary_search(&id).is_ok())).unwrap_or_default());
    *last = Some((file.to_path_buf(), changed, ids, info.clone()));
    info
}

/// Whether a game's folder really has the game in it. A few settings or mods that were left behind are not a game, so a
/// twentieth of the size Steam wrote down must be there. The count stops as soon as it is enough.
fn holds(dir: &Path, size: u64) -> bool {
    use std::io::ErrorKind::PermissionDenied;
    let need = (size / 20).clamp(1, 500_000_000);
    if std::fs::symlink_metadata(dir).is_ok_and(|m| m.file_type().is_symlink()) && !dir.exists() {
        // a link to a folder on a drive that is not connected now
        return true;
    }
    let mut sum = 0;
    let mut todo = vec![(dir.to_path_buf(), 0)];
    while let Some((d, deep)) = todo.pop() {
        let l = match std::fs::read_dir(&d) {
            Ok(l) => l,
            // Windows may hide a folder from this app. That says nothing about the game
            Err(e) if deep == 0 && e.kind() == PermissionDenied => return true,
            Err(_) => continue,
        };
        for e in l.flatten() {
            let m = if e.file_type().is_ok_and(|t| t.is_symlink()) { std::fs::metadata(e.path()) } else { e.metadata() };
            let Ok(m) = m else { continue };
            if m.is_file() {
                sum += m.len();
                if sum >= need {
                    return true;
                }
            } else if m.is_dir() && deep < 8 {
                todo.push((e.path(), deep + 1));
            }
        }
    }
    false
}

/// Installed games, and the ones this account played before that are not installed now.
pub fn scan(root: &Path) -> Vec<Found> {
    let me = account(root);
    let mut minutes: HashMap<u32, (u64, u64)> = HashMap::new();
    if let Some(t) = me.as_ref().and_then(|m| text(&root.join(format!("userdata/{}/config/localconfig.vdf", m.short)))) {
        if let Some(a) = parse_text(&t).path(&["UserLocalConfigStore", "Software", "Valve", "Steam", "apps"]) {
            for (id, v) in a.items() {
                if let Ok(id) = id.parse() {
                    minutes.insert(id, (v.num("Playtime"), v.num("LastPlayed")));
                }
            }
        }
    }
    let mut out: BTreeMap<u32, Found> = BTreeMap::new();
    for lib in libraries(root) {
        for f in list(&lib.join("steamapps")) {
            if !f.file_name().is_some_and(|n| n.to_string_lossy().starts_with("appmanifest_")) {
                continue;
            }
            let Some(n) = text(&f).map(|t| parse_text(&t)) else { continue };
            let Some(a) = n.get("AppState") else { continue };
            let id = a.num("appid") as u32;
            let dir = lib.join("steamapps/common").join(a.text("installdir"));
            // bit 4 means every file is in place. The sheet can outlive the game, when its folder was removed by hand
            if id == 0 || a.num("StateFlags") & 4 == 0 || !holds(&dir, a.num("SizeOnDisk")) {
                continue;
            }
            out.insert(id, Found { name: a.text("name"), installed: true, path: tidy(&dir), size: a.num("SizeOnDisk"), last: a.num("LastPlayed"), ..Default::default() });
        }
    }
    for (id, (min, last)) in &minutes {
        // Steam writes the second day of 1970 where it does not know when
        if *min > 0 || *last > 86_400 {
            out.entry(*id).or_default();
        }
    }
    let info = described(&root.join("appcache/appinfo.vdf"), out.keys().copied().collect());
    out.into_iter()
        .filter_map(|(id, mut g)| {
            if let Some(c) = info.get(&id) {
                let kind = c.text("type").to_lowercase();
                if !matches!(kind.as_str(), "game" | "demo" | "beta" | "") {
                    return None;
                }
                if g.name.is_empty() {
                    g.name = c.text("name");
                }
                // Steam calls some programs games. Their genres, from Animation to Game Development, tell
                g.tool = c.get("genres").is_some_and(|n| n.items().iter().any(|(_, v)| {
                    let n = match v { Node::Int(n) => *n, Node::Text(s) => s.parse().unwrap_or(0), _ => 0 };
                    matches!(n, 51 | 52 | 53 | 55 | 57..=60)
                }));
                g.meta = c.num("metacritic_score") as u32;
                let day = [c.num("original_release_date"), c.num("steam_release_date")].into_iter().find(|t| *t > 0).unwrap_or(0);
                g.year = if day > 0 { (1970 + day / 31_556_952) as u32 } else { 0 };
                for (_, t) in c.get("store_tags").map(|n| n.items()).unwrap_or_default() {
                    let n = match t {
                        Node::Int(n) => *n,
                        Node::Text(s) => s.parse().unwrap_or(0),
                        _ => 0,
                    };
                    if let Some((_, w)) = TAGS.iter().find(|x| x.0 == n) {
                        if !g.tags.contains(w) && g.tags.len() < 4 {
                            g.tags.push(w);
                        }
                    }
                }
                g.dev = c
                    .get("associations")
                    .and_then(|a| a.items().iter().find(|(_, v)| v.text("type") == "developer"))
                    .map(|(_, v)| v.text("name"))
                    .unwrap_or_default();
            } else if matches!(id, 228_980 | 250_820 | 1_070_560 | 1_391_110 | 1_628_350 | 1_493_710) || g.name.contains("Proton ") {
                return None; // Steam's own tools
            }
            // a played game that Steam's own cache does not describe goes on without a name, and the store is asked for it
            if let Some((min, last)) = minutes.get(&id) {
                g.minutes = Some(*min);
                g.last = g.last.max(*last);
            }
            [g.cover, g.hero, g.logo] = pictures(root, id);
            g.src = "steam";
            g.id = id.to_string();
            g.launch = format!("steam://rungameid/{id}");
            Some(g)
        })
        .collect()
}

fn tidy(p: &Path) -> String {
    let s = p.to_string_lossy().to_string();
    if cfg!(windows) { s.replace('/', "\\") } else { s }
}

#[derive(Debug, Serialize, PartialEq)]
pub struct Achievement {
    /// Steam's own key, used to join the share of players.
    pub key: String,
    pub name: String,
    pub desc: String,
    pub hidden: bool,
    pub icon: String,
    /// Unix seconds. None while it is locked.
    pub at: Option<u64>,
}

pub fn stats_file(root: &Path, id: &str) -> Option<PathBuf> {
    Some(root.join(format!("appcache/stats/UserGameStats_{}_{id}.bin", account(root)?.short)))
}

/// Names come from the list Steam saves when a game is opened, and unlocked state from the player's own file beside it.
pub fn achievements(root: &Path, id: &str) -> Option<Vec<Achievement>> {
    id.parse::<u32>().ok()?;
    let bin = |p: PathBuf| std::fs::read(p).ok().and_then(|b| parse_binary(&mut Reader::new(&b), None));
    let schema = bin(root.join(format!("appcache/stats/UserGameStatsSchema_{id}.bin")))?;
    let mine = stats_file(root, id).and_then(bin);
    let word = |n: Option<&Node>| match n {
        Some(Node::Text(s)) => s.clone(),
        Some(m @ Node::Map(_)) => m.text("english"),
        _ => String::new(),
    };
    let mut out = Vec::new();
    for (stat, v) in schema.path(&[id, "stats"])?.items() {
        let Some(bits) = v.get("bits") else { continue };
        let my = mine.as_ref().and_then(|m| m.path(&["cache", stat]));
        let mask = my.map_or(0, |m| m.num("data"));
        for (n, b) in bits.items() {
            let Some(d) = b.get("display") else { continue };
            let bit = n.parse::<u32>().unwrap_or(99);
            let on = bit < 32 && mask >> bit & 1 == 1;
            let icon = d.text("icon");
            out.push(Achievement {
                key: b.text("name"),
                name: word(d.get("name")),
                desc: word(d.get("desc")),
                hidden: d.num("hidden") == 1,
                icon: if icon.is_empty() { icon } else { format!("https://shared.akamai.steamstatic.com/community_assets/images/apps/{id}/{icon}") },
                at: on.then(|| my.and_then(|m| m.get("AchievementTimes")).map_or(0, |t| t.num(n))),
            });
        }
    }
    (!out.is_empty()).then_some(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{found::tests::Tmp, vdf::tests::write};

    fn sample(name: &str) -> Tmp {
        let t = Tmp::new(name);
        let lib2 = t.0.join("lib2");
        t.put("config/loginusers.vdf", "\"users\" { \"76561197960265729\" { \"PersonaName\" \"Old\" \"MostRecent\" \"0\" } \"76561197960265730\" { \"PersonaName\" \"Me\" \"MostRecent\" \"1\" } }");
        // Steam writes each backslash of a Windows path twice
        let steam = |p: &Path| p.display().to_string().replace('\\', "\\\\");
        t.put("steamapps/libraryfolders.vdf", format!("\"libraryfolders\" {{ \"0\" {{ \"path\" \"{}\" }} \"1\" {{ \"path\" \"{}\" }} }}", steam(&t.0), steam(&lib2)));
        t.put("steamapps/appmanifest_620.acf", "\"AppState\" { \"appid\" \"620\" \"name\" \"Portal 2\" \"StateFlags\" \"4\" \"installdir\" \"Portal 2\" \"SizeOnDisk\" \"12000000000\" \"LastPlayed\" \"5\" }");
        t.put("steamapps/appmanifest_228980.acf", "\"AppState\" { \"appid\" \"228980\" \"name\" \"Steamworks Common Redistributables\" \"StateFlags\" \"4\" \"installdir\" \"x\" }");
        t.put("steamapps/appmanifest_10.acf", "\"AppState\" { \"appid\" \"10\" \"name\" \"Half downloaded\" \"StateFlags\" \"1026\" \"installdir\" \"y\" }");
        t.put("steamapps/common/Portal 2/portal2/pak01.vpk", "");
        std::fs::File::options().write(true).open(t.0.join("steamapps/common/Portal 2/portal2/pak01.vpk")).unwrap().set_len(700_000_000).unwrap();
        t.put("lib2/steamapps/common/Stardew Valley/game.exe", "x");
        t.put("lib2/steamapps/appmanifest_413150.acf", "\"AppState\" { \"appid\" \"413150\" \"name\" \"Stardew Valley\" \"StateFlags\" \"4\" \"installdir\" \"Stardew Valley\" }");
        t.put("userdata/2/config/localconfig.vdf", "\"UserLocalConfigStore\" { \"Software\" { \"valve\" { \"Steam\" { \"apps\" { \"620\" { \"LastPlayed\" \"1700000000\" \"Playtime\" \"1021\" } \"99\" { \"Playtime\" \"30\" } } } } } }");
        t.put("appcache/librarycache/620/abcd/library_600x900.jpg", "x");
        t
    }

    #[test]
    fn reads_installed_games_from_every_library() {
        let t = sample("steam");
        let a = scan(&t.0);
        assert_eq!(a.iter().map(|g| g.name.as_str()).collect::<Vec<_>>(), ["", "Portal 2", "Stardew Valley"]);
        // played before and unknown to the cache: kept, so the store can say what it is
        assert_eq!((a[0].id.as_str(), a[0].minutes, a[0].installed), ("99", Some(30), false));
        let a = &a[1..];
        assert_eq!((a[0].minutes, a[0].last, a[0].size), (Some(1021), 1_700_000_000, 12_000_000_000));
        assert!(a[0].cover.ends_with("library_600x900.jpg"));
        assert!(a[1].path.contains("lib2"));
        assert_eq!(account(&t.0).unwrap().name, "Me");
    }

    #[test]
    fn a_sheet_without_its_game_is_not_an_installed_game() {
        let t = sample("left");
        let sheet = |id: u32, dir: &str, size: u64| t.put(&format!("steamapps/appmanifest_{id}.acf"), format!("\"AppState\" {{ \"appid\" \"{id}\" \"name\" \"{dir}\" \"StateFlags\" \"4\" \"installdir\" \"{dir}\" \"SizeOnDisk\" \"{size}\" }}"));
        sheet(1, "Gone", 5_000_000_000);
        sheet(2, "Empty", 0);
        std::fs::create_dir_all(t.0.join("steamapps/common/Empty/saves")).unwrap();
        sheet(3, "Only settings", 5_000_000_000);
        t.put("steamapps/common/Only settings/user/settings.ini", vec![b'x'; 9000]);
        // played before, so it stays in the library as a game that is not installed
        sheet(99, "Played", 1_000_000);
        let a = scan(&t.0);
        assert_eq!(a.iter().filter(|g| g.installed).map(|g| g.name.as_str()).collect::<Vec<_>>(), ["Portal 2", "Stardew Valley"]);
        assert!(!a.iter().any(|g| ["1", "2", "3"].contains(&g.id.as_str())));
        assert!(a.iter().any(|g| g.id == "99" && !g.installed));
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink("/not/connected", t.0.join("steamapps/common/Gone")).unwrap();
            assert!(scan(&t.0).iter().any(|g| g.id == "1" && g.installed));
        }
    }

    #[test]
    fn joins_the_list_with_what_is_unlocked() {
        let t = sample("ach");
        let put = |at: &str, src: &str| {
            let mut n = parse_text(src);
            fn ints(n: &mut Node) {
                if let Node::Map(a) = n {
                    for (k, v) in a {
                        match v {
                            Node::Text(s) if k == "data" || k.parse::<u32>().is_ok() => *v = Node::Int(s.parse().unwrap()),
                            v => ints(v),
                        }
                    }
                }
            }
            ints(&mut n);
            let mut b = Vec::new();
            write(&n, &mut b, &mut None);
            t.put(at, b);
        };
        put("appcache/stats/UserGameStatsSchema_620.bin", "\"620\" { \"gamename\" \"Portal 2\" \"stats\" { \"1\" { \"type\" \"4\" \"bits\" { \"0\" { \"name\" \"ACH.A\" \"display\" { \"name\" { \"english\" \"Wake Up Call\" } \"desc\" { \"english\" \"Survive\" } \"hidden\" \"0\" \"icon\" \"a.jpg\" } } \"1\" { \"name\" \"ACH.B\" \"display\" { \"name\" \"Secret\" \"hidden\" \"1\" } } } } } }");
        put("appcache/stats/UserGameStats_2_620.bin", "\"cache\" { \"1\" { \"data\" \"2\" \"AchievementTimes\" { \"1\" \"1600000000\" } } }");
        let a = achievements(&t.0, "620").unwrap();
        assert_eq!((a[0].name.as_str(), a[0].at, a[0].hidden), ("Wake Up Call", None, false));
        assert_eq!((a[1].name.as_str(), a[1].at, a[1].hidden), ("Secret", Some(1_600_000_000), true));
        assert!(achievements(&t.0, "../x").is_none());
    }
}

//! Windows games on Linux. Proton, Heroic and Lutris give a game a small Windows of its own (a prefix), and its saves are inside.
//! Everything here is only read. On Windows there is none of it.

use std::path::{Path, PathBuf};

#[derive(Debug, Clone, PartialEq)]
pub struct Prefix {
    /// The folder that has `drive_c` in it.
    pub at: PathBuf,
    /// The game on Steam that it was made for, or 0.
    pub steam: u32,
    /// The folder of the game that it was made for. Empty for the one that Wine uses when nothing else is said.
    pub game: PathBuf,
}

impl Prefix {
    fn new(at: PathBuf, steam: u32, game: PathBuf) -> Option<Self> {
        // some launchers name the folder around Proton's own
        let at = if at.join("drive_c").is_dir() { at } else { at.join("pfx") };
        at.join("drive_c").is_dir().then_some(Prefix { at, steam, game })
    }

    /// The places of Windows, under the names that the list of saves uses.
    pub fn places(&self) -> Vec<(&'static str, PathBuf)> {
        let c = self.at.join("drive_c");
        let users = c.join("users");
        let me = Some(users.join("steamuser")).filter(|p| p.is_dir()).or_else(|| {
            let mut l: Vec<PathBuf> = std::fs::read_dir(&users).ok()?.flatten().map(|e| e.path()).filter(|p| p.is_dir() && p.file_name().is_some_and(|n| !n.eq_ignore_ascii_case("public"))).collect();
            l.sort();
            l.into_iter().next()
        });
        let mut a = vec![("<winPublic>", users.join("Public")), ("<winProgramData>", c.join("ProgramData")), ("<winDir>", c.join("windows"))];
        if let Some(me) = me {
            a.extend([("<winDocuments>", me.join("Documents")), ("<winAppData>", me.join("AppData/Roaming")), ("<winLocalAppData>", me.join("AppData/Local")), ("<home>", me)]);
        }
        a
    }
}

/// The prefix of one game: Steam's for it, the one its launcher names, the one that the game stands in, or Wine's own.
pub fn pick(all: &[Prefix], steam: u32, dir: &Path) -> Option<Prefix> {
    let own = |p: &&Prefix| steam > 0 && p.steam == steam;
    let set = |p: &&Prefix| p.game.components().count() > 1 && dir.starts_with(&p.game);
    all.iter().find(own).or_else(|| all.iter().filter(set).max_by_key(|p| p.game.components().count())).cloned().or_else(|| {
        let c = dir.ancestors().find(|d| d.file_name().is_some_and(|n| n == "drive_c"))?;
        Prefix::new(c.parent()?.into(), 0, PathBuf::new())
    }).or_else(|| all.iter().find(|p| p.steam == 0 && p.game.as_os_str().is_empty()).filter(|_| dir.is_absolute()).cloned())
}

#[cfg(windows)]
pub fn all() -> Vec<Prefix> {
    vec![]
}

#[cfg(not(windows))]
pub fn all() -> Vec<Prefix> {
    let Some(home) = std::env::var_os("HOME").map(PathBuf::from) else { return vec![] };
    let mut a = vec![];
    for l in crate::steam::root().map(|r| crate::steam::libraries(&r)).unwrap_or_default() {
        a.extend(proton(&l.join("steamapps/compatdata")));
    }
    a.extend(crate::stores::heroic_dir().map(|d| heroic(&d)).unwrap_or_default());
    for d in [".local/share/lutris/games", ".config/lutris/games", ".var/app/net.lutris.Lutris/data/lutris/games", ".var/app/net.lutris.Lutris/config/lutris/games"] {
        a.extend(lutris(&home.join(d)));
    }
    a.extend(Prefix::new(home.join("Games/umu/umu-default"), 0, PathBuf::new()));
    a.extend(Prefix::new(std::env::var_os("WINEPREFIX").map(PathBuf::from).unwrap_or_else(|| home.join(".wine")), 0, PathBuf::new()));
    a
}

/// A program made for Windows.
#[cfg(not(windows))]
pub fn is_program(p: &Path) -> bool {
    p.is_file() && p.extension().is_some_and(|e| ["exe", "bat", "msi"].iter().any(|x| e.eq_ignore_ascii_case(x)))
}

/// Starts it with umu (Proton without Steam) or with Wine, in the prefix that the game already has.
#[cfg(not(windows))]
pub fn command(p: &Path) -> Result<std::process::Command, String> {
    let has = |n: &str| std::env::var_os("PATH").is_some_and(|l| std::env::split_paths(&l).any(|d| d.join(n).is_file()));
    let runner = ["umu-run", "wine"].into_iter().find(|n| has(n)).ok_or("This is a Windows game. Install Wine or umu-launcher to start it here, or add it to Steam, Heroic or Lutris")?;
    let mut c = std::process::Command::new(runner);
    if runner == "wine" && !p.extension().is_some_and(|e| e.eq_ignore_ascii_case("exe")) {
        c.arg("start").arg("/unix");
    }
    c.arg(p);
    if let Some(x) = pick(&all(), 0, p.parent().unwrap_or(p)) {
        // Proton wants the folder around its own
        let at = if runner == "umu-run" && x.at.ends_with("pfx") { x.at.parent().unwrap_or(&x.at).to_path_buf() } else { x.at };
        c.env("WINEPREFIX", at);
    }
    Ok(c)
}

/// An AppImage carries its own libraries, and a game or a browser that it starts must not get them.
#[cfg(not(windows))]
pub fn outside(c: &mut std::process::Command) {
    let Some(ours) = std::env::var_os("APPDIR").map(PathBuf::from).filter(|d| d.is_absolute()) else { return };
    for (k, v) in std::env::vars_os() {
        let l: Vec<PathBuf> = std::env::split_paths(&v).collect();
        let rest: Vec<&PathBuf> = l.iter().filter(|p| !p.starts_with(&ours)).collect();
        if rest.len() == l.len() {
            continue;
        }
        match std::env::join_paths(rest).ok().filter(|v| !v.is_empty()) {
            Some(v) => c.env(k, v),
            None => c.env_remove(k),
        };
    }
}

/// `Z:\home\me\Game\game.exe`, as Wine shows a program, as a path of this PC.
#[cfg(not(windows))]
pub fn real(word: &str, prefix: &str) -> Option<String> {
    let b = word.as_bytes();
    if b.len() > 3 && b[1] == b':' && b[2] == b'\\' {
        let rest = word[3..].replace('\\', "/");
        return Some(if b[0].eq_ignore_ascii_case(&b'z') { format!("/{rest}") } else { format!("{}/drive_{}/{rest}", prefix.trim_end_matches('/'), (b[0] as char).to_ascii_lowercase()) });
    }
    word.starts_with('/').then(|| word.to_string())
}

#[cfg(not(windows))]
fn inside(d: &Path) -> Vec<PathBuf> {
    std::fs::read_dir(d).map(|l| l.flatten().map(|e| e.path()).collect()).unwrap_or_default()
}

#[cfg(not(windows))]
fn proton(d: &Path) -> Vec<Prefix> {
    inside(d).into_iter().filter_map(|p| {
        let id = p.file_name()?.to_str()?.parse().ok().filter(|n| *n > 9)?;
        Prefix::new(p, id, PathBuf::new())
    }).collect()
}

/// Heroic keeps a sheet of settings for each game, and says where the game is in the list of its store.
#[cfg(not(windows))]
fn heroic(d: &Path) -> Vec<Prefix> {
    use serde_json::Value;
    let json = |p: PathBuf| std::fs::read_to_string(p).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()).unwrap_or_default();
    let mut at: Vec<(String, PathBuf)> = vec![];
    let word = |v: &Value| v.as_str().unwrap_or_default().to_string();
    for v in json(d.join("legendaryConfig/legendary/installed.json")).as_object().into_iter().flatten() {
        at.push((v.0.clone(), word(&v.1["install_path"]).into()));
    }
    for v in json(d.join("gog_store/installed.json"))["installed"].as_array().into_iter().flatten() {
        at.push((word(&v["appName"]), word(&v["install_path"]).into()));
    }
    at.into_iter().filter(|x| !x.0.is_empty() && !x.0.contains(['/', '\\']) && x.1.is_absolute()).filter_map(|(id, game)| {
        let p = word(&json(d.join("GamesConfig").join(format!("{id}.json")))[&id]["winePrefix"]);
        Prefix::new(Some(PathBuf::from(p)).filter(|p| p.is_absolute())?, 0, game)
    }).collect()
}

/// Lutris writes one small YAML file for each game. Two of its lines matter.
#[cfg(not(windows))]
fn lutris(d: &Path) -> Vec<Prefix> {
    inside(d).into_iter().filter(|p| p.extension().is_some_and(|e| e == "yml")).filter_map(|p| {
        let t = std::fs::read_to_string(p).ok()?;
        let line = |k: &str| t.lines().find_map(|l| l.trim().strip_prefix(k)).map(|v| PathBuf::from(v.trim().trim_matches(['"', '\'']))).filter(|v| v.is_absolute());
        let exe = line("exe:")?;
        Prefix::new(line("prefix:")?, 0, exe.parent()?.into())
    }).collect()
}

#[cfg(all(test, not(windows)))]
mod tests {
    use super::*;
    use crate::book::Places;
    use crate::found::tests::Tmp;

    #[test]
    fn each_game_has_its_own_windows() {
        let t = Tmp::new("wine");
        t.put("compatdata/1145360/pfx/drive_c/users/steamuser/Documents/Saved Games/Hades/Profile1.sav", "x");
        t.put("compatdata/0/pfx/drive_c/x", "x");
        t.put("h/legendaryConfig/legendary/installed.json", &format!(r#"{{"abc":{{"install_path":"{}/Games/Control"}}}}"#, t.0.display()));
        t.put("h/GamesConfig/abc.json", &format!(r#"{{"abc":{{"winePrefix":"{}/pre/Control"}}}}"#, t.0.display()));
        t.put("pre/Control/pfx/drive_c/users/me/a", "x");
        t.put("lutris/fallout.yml", &format!("game:\n  exe: {0}/old/drive_c/Fallout/fallout.exe\n  prefix: {0}/old\n", t.0.display()));
        t.put("old/drive_c/users/Public/a", "x");
        let mut all = proton(&t.0.join("compatdata"));
        assert_eq!(all.len(), 1);
        all.extend(heroic(&t.0.join("h")));
        all.extend(lutris(&t.0.join("lutris")));
        let at = |id, d: &str| pick(&all, id, &t.0.join(d)).map(|p| p.at.strip_prefix(&t.0).unwrap().display().to_string());
        assert_eq!(at(1145360, "").as_deref(), Some("compatdata/1145360/pfx"));
        assert_eq!(at(0, "Games/Control/bin").as_deref(), Some("pre/Control/pfx"));
        assert_eq!(at(0, "old/drive_c/Fallout").as_deref(), Some("old"));
        assert_eq!(at(0, "Games/Native"), None);
        assert_eq!(all[0].places().last().unwrap().1, t.0.join("compatdata/1145360/pfx/drive_c/users/steamuser"));
    }

    #[test]
    fn a_program_of_windows_has_a_place_here() {
        assert_eq!(real(r"Z:\home\me\Games\X\x.exe", "/p").as_deref(), Some("/home/me/Games/X/x.exe"));
        assert_eq!(real(r"C:\Games\X\x.exe", "/p/pfx/").as_deref(), Some("/p/pfx/drive_c/Games/X/x.exe"));
        assert_eq!((real("explorer.exe", "/p"), real("/opt/x.exe", "/p").as_deref()), (None, Some("/opt/x.exe")));
    }

    #[test]
    fn a_save_goes_between_windows_and_proton() {
        let t = Tmp::new("wine-save");
        let p = Prefix { at: t.0.join("pfx"), steam: 7, game: PathBuf::new() };
        // the list says "Maker", the game wrote "maker"
        t.put("pfx/drive_c/users/steamuser/AppData/Roaming/maker/Game/a.sav", "one");
        t.put("home/.config/x", "x");
        let linux = Places::with(vec![("<home>", t.0.join("home"))], vec![p]);
        let here = linux.of_game(7, "");
        let save = t.0.join("pfx/drive_c/users/steamuser/AppData/Roaming/maker");
        assert_eq!(here.short(&save, None).as_deref(), Some("<winAppData>/maker"));
        assert_eq!(here.long("<home>/AppData/LocalLow/X", None).unwrap(), t.0.join("pfx/drive_c/users/steamuser/AppData/LocalLow/X"));
        assert_eq!(here.long("<home>/.config/x", None).unwrap(), t.0.join("home/.config/x"));
        assert_eq!(linux.of_game(8, "").long("<winAppData>/maker", None), None);
        let e = crate::book::Entry { name: "Game".into(), steam: 7, saves: vec!["<winAppData>/Maker/Game".into()], ..Default::default() };
        let ask = crate::book::Ask { id: "g".into(), name: "Game".into(), dir: String::new(), steam: 7, kept: String::new() };
        assert_eq!(crate::book::roots(&[e], &linux, &[ask])["g"], [save.join("Game")]);
    }
}

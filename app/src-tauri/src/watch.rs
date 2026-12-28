//! Notices a game starting and closing by looking at which programs run. It never opens, reads or changes a game.

use crate::found::is_helper;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Deserialize)]
pub struct Target {
    pub id: String,
    pub dir: String,
    /// Steam's number, when the game has one. On Linux a Windows game shows it in its environment.
    #[serde(default)]
    pub steam: String,
    #[serde(default)]
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Play {
    pub id: String,
    /// Unix milliseconds.
    pub at: u64,
    /// Time with the game open and the PC awake.
    pub ms: u64,
}

pub enum Event {
    Start(Play),
    Tick(Play),
    Stop(Play),
}

/// The list is replaced as a whole, so a new one is seen without comparing what is in it.
pub type Targets = Arc<Mutex<Arc<Vec<Target>>>>;

fn flat(p: &str) -> String {
    p.replace('/', "\\").trim_end_matches('\\').to_lowercase()
}

/// The folders to look for, written one way, with the place of each game in the list.
pub fn folders(targets: &[Target]) -> Vec<(String, usize)> {
    targets.iter().enumerate().filter(|(_, t)| t.dir.len() > 3).map(|(i, t)| (flat(&t.dir) + "\\", i)).collect()
}

/// The game whose folder holds this program. The deepest folder wins when one is inside another.
pub fn owner(exe: &str, folders: &[(String, usize)]) -> Option<usize> {
    let e = flat(exe);
    let file = e.rsplit('\\').next().unwrap_or("");
    if is_helper(file) {
        return None;
    }
    folders.iter().filter(|(d, _)| e.starts_with(d)).max_by_key(|(d, _)| d.len()).map(|x| x.1)
}

/// One running program: its number, and something that tells it from a later program that gets the same number.
type Key = (u32, u64);

/// The programs that run now. Windows is asked for their names and places only, through the narrowest access it has.
#[cfg(windows)]
mod programs {
    use super::Key;
    use std::hash::{DefaultHasher, Hash, Hasher};
    use windows::core::PWSTR;
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::*;
    use windows::Win32::System::Threading::{OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION};

    #[derive(Default)]
    pub struct Programs;

    impl Programs {
        pub fn list(&mut self) -> Vec<Key> {
            let mut all = vec![];
            unsafe {
                let Ok(snap) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) else { return all };
                let mut e = PROCESSENTRY32W { dwSize: size_of::<PROCESSENTRY32W>() as u32, ..Default::default() };
                let mut more = Process32FirstW(snap, &mut e);
                while more.is_ok() {
                    let mut h = DefaultHasher::new();
                    let end = e.szExeFile.iter().position(|c| *c == 0).unwrap_or(e.szExeFile.len());
                    (e.th32ParentProcessID, &e.szExeFile[..end]).hash(&mut h);
                    all.push((e.th32ProcessID, h.finish()));
                    more = Process32NextW(snap, &mut e);
                }
                let _ = CloseHandle(snap);
            }
            all
        }

        pub fn exe(&self, k: &Key) -> Option<String> {
            let (mut path, mut n) = ([0u16; 1024], 1024u32);
            unsafe {
                let p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, k.0).ok()?;
                let ok = QueryFullProcessImageNameW(p, PROCESS_NAME_WIN32, PWSTR(path.as_mut_ptr()), &mut n);
                let _ = CloseHandle(p);
                ok.ok()?;
            }
            Some(String::from_utf16_lossy(&path[..n as usize]))
        }

        pub fn steam(&self, _: &Key) -> Option<String> {
            None
        }
    }
}

#[cfg(not(windows))]
mod programs {
    use super::Key;
    use sysinfo::{Pid, Process, ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

    #[derive(Default)]
    pub struct Programs(System);

    impl Programs {
        pub fn list(&mut self) -> Vec<Key> {
            let kind = ProcessRefreshKind::nothing().without_tasks().with_exe(UpdateKind::OnlyIfNotSet).with_cmd(UpdateKind::OnlyIfNotSet).with_environ(UpdateKind::OnlyIfNotSet);
            self.0.refresh_processes_specifics(ProcessesToUpdate::All, true, kind);
            self.0.processes().iter().map(|(id, p)| (id.as_u32(), p.start_time())).collect()
        }

        fn get(&self, k: &Key) -> Option<&Process> {
            self.0.process(Pid::from_u32(k.0))
        }

        pub fn exe(&self, k: &Key) -> Option<String> {
            let p = self.get(k)?;
            let exe = p.exe()?;
            // a Windows game runs as Wine, and its own file is the first word of the command
            if exe.file_name()?.to_string_lossy().starts_with("wine") {
                let word = p.cmd().first()?.to_string_lossy();
                let prefix = self.said(k, "WINEPREFIX=").or_else(|| Some(format!("{}/.wine", std::env::var("HOME").ok()?)))?;
                return crate::wine::real(&word, &prefix);
            }
            Some(exe.to_string_lossy().into_owned())
        }

        fn said(&self, k: &Key, name: &str) -> Option<String> {
            self.get(k)?.environ().iter().find_map(|e| Some(e.to_str()?.strip_prefix(name)?.to_string()))
        }

        pub fn steam(&self, k: &Key) -> Option<String> {
            self.said(k, "SteamAppId=")
        }
    }
}

const STEP: Duration = Duration::from_secs(3);

pub fn run(targets: Targets, mut send: impl FnMut(Event) + Send + 'static) {
    std::thread::spawn(move || {
        let mut all = programs::Programs::default();
        let mut now: Option<Play> = None;
        let mut gone = 0;
        let mut last = Instant::now();
        // what each running program turned out to be. Only a program that just opened is looked up
        let mut list = targets.lock().unwrap().clone();
        let mut dirs = folders(&list);
        let mut known: HashMap<Key, Option<usize>> = HashMap::new();
        loop {
            std::thread::sleep(STEP);
            let step = last.elapsed();
            last = Instant::now();
            let new = targets.lock().unwrap().clone();
            if !Arc::ptr_eq(&new, &list) {
                list = new;
                dirs = folders(&list);
                known.clear();
            }
            if list.is_empty() && now.is_none() {
                continue;
            }
            let keys = all.list();
            let which = |k: &Key| {
                all.exe(k).and_then(|e| owner(&e, &dirs)).or_else(|| {
                    let n = all.steam(k)?;
                    list.iter().position(|t| !t.steam.is_empty() && t.steam == n)
                })
            };
            let open: Vec<usize> = keys.iter().filter_map(|k| *known.entry(*k).or_insert_with(|| which(k))).collect();
            if known.len() > keys.len() * 2 + 64 {
                let here: HashSet<&Key> = keys.iter().collect();
                known.retain(|k, _| here.contains(k));
            }
            let running = |id: Option<&str>| open.iter().map(|i| &list[*i].id).find(|x| id.map_or(true, |id| id == x.as_str())).cloned();
            match &mut now {
                Some(p) => {
                    if running(Some(&p.id)).is_some() {
                        gone = 0;
                        // a long gap means the PC slept, and that is not play
                        if step < STEP * 5 {
                            p.ms += step.as_millis() as u64;
                        }
                        send(Event::Tick(p.clone()));
                    } else {
                        // some games close and open again while they start
                        gone += 1;
                        if gone >= 3 {
                            send(Event::Stop(p.clone()));
                            now = None;
                            gone = 0;
                        }
                    }
                }
                None => {
                    if let Some(id) = running(None) {
                        let at = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0);
                        let p = Play { id, at, ms: 0 };
                        send(Event::Start(p.clone()));
                        now = Some(p);
                    }
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn t(id: &str, dir: &str) -> Target {
        Target { id: id.into(), dir: dir.into(), steam: String::new(), name: String::new() }
    }

    #[test]
    fn matches_the_right_game() {
        let a = [t("portal", r"D:\Steam\steamapps\common\Portal"), t("portal2", r"D:\Steam\steamapps\common\Portal 2"), t("all", r"D:\Steam")];
        let d = folders(&a);
        let id = |exe: &str| owner(exe, &d).map(|i| a[i].id.as_str());
        assert_eq!(id(r"d:\steam\STEAMAPPS\common\Portal 2\portal2.exe"), Some("portal2"));
        assert_eq!(id(r"D:\Steam\steamapps\common\Portal\hl2.exe"), Some("portal"));
        assert_eq!(id(r"D:\Steam\steamapps\common\Portal 2\UnityCrashHandler64.exe"), None);
        assert_eq!(id(r"C:\Windows\explorer.exe"), None);
    }

    #[test]
    fn sees_a_program_open_and_close() {
        let d = crate::found::tests::Tmp::new("watch");
        let (from, args): (_, &[&str]) = if cfg!(windows) { (r"C:\windows\system32\ping.exe", &["-n", "8", "127.0.0.1"]) } else { ("/bin/sleep", &["7"]) };
        let exe = d.0.join("game.exe");
        std::fs::copy(from, &exe).unwrap();
        let list: Targets = Arc::new(Mutex::new(Arc::new(vec![t("g", &d.0.to_string_lossy())])));
        let (tx, rx) = std::sync::mpsc::channel();
        run(list, move |e| drop(tx.send(e)));
        let mut c = std::process::Command::new(&exe).args(args).spawn().unwrap();
        let mut ticks = 0;
        loop {
            match rx.recv_timeout(Duration::from_secs(25)).expect("nothing happened") {
                Event::Start(p) => assert_eq!(p.id, "g"),
                Event::Tick(_) => {
                    ticks += 1;
                    let _ = c.try_wait();
                }
                Event::Stop(p) => {
                    assert!(ticks >= 1 && p.ms >= 2500 && p.ms < 9000, "{ticks} {}", p.ms);
                    break;
                }
            }
        }
    }

    /// `WINGAME=/path/to/a/program.exe cargo test a_real_wine_program -- --ignored`, with Wine and a screen
    #[test]
    #[ignore]
    #[cfg(not(windows))]
    fn a_real_wine_program() {
        let p = std::path::PathBuf::from(std::env::var("WINGAME").unwrap());
        let mut c = crate::wine::command(&p).unwrap().current_dir(p.parent().unwrap()).spawn().unwrap();
        let mut all = programs::Programs::default();
        let seen = (0..40).any(|_| {
            std::thread::sleep(Duration::from_millis(500));
            all.list().iter().filter_map(|k| all.exe(k)).any(|e| e.eq_ignore_ascii_case(&p.to_string_lossy()))
        });
        let _ = c.kill();
        assert!(seen);
    }
}

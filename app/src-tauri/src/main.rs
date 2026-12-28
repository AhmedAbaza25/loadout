// The console window stays away in the finished app, and helps while it is being built.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod account;
mod backup;
#[cfg_attr(not(windows), allow(dead_code))]
mod battlenet;
mod book;
mod deals;
mod epic;
mod found;
mod frame;
mod galaxy;
mod history;
mod hours;
mod marks;
mod net;
mod old;
mod packaged;
mod pc;
mod playnite;
mod reader;
mod say;
mod signin;
mod steam;
mod stores;
#[cfg_attr(not(windows), allow(dead_code))]
mod ubisoft;
mod update;
mod twin;
mod vault;
mod vdf;
mod watch;
mod widget;
mod wine;
mod xbox;

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, WindowEvent};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;

type Res<T> = Result<T, String>;

#[derive(Default)]
struct Core {
    targets: watch::Targets,
    /// Closing the window keeps the app in the tray, so play time is still counted.
    background: AtomicBool,
    /// The window is minimized or in the tray.
    small: AtomicBool,
    playing: std::sync::Mutex<Option<watch::Play>>,
    /// An update that is ready goes in when the app closes.
    update_on_exit: AtomicBool,
    widget: widget::Widget,
}

fn say<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn data(app: &AppHandle) -> Res<PathBuf> {
    let d = app.path().app_data_dir().map_err(say)?;
    std::fs::create_dir_all(&d).map_err(say)?;
    Ok(d)
}

/// Out of sight the page stops drawing: no motion, no video, and its memory goes back to the PC. What it hears from the
/// play timer still arrives. Windows does not tell the page by itself that its window is hidden or minimized.
#[cfg(windows)]
fn awake(w: &tauri::WebviewWindow, on: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW as LOW, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL as NORMAL};
    use windows::core::Interface;
    let _ = w.with_webview(move |v| unsafe {
        let c = v.controller();
        let _ = c.SetIsVisible(on);
        // older web views do not have this
        if let Ok(v) = c.CoreWebView2().and_then(|v| v.cast::<ICoreWebView2_19>()) {
            let _ = v.SetMemoryUsageTargetLevel(if on { NORMAL } else { LOW });
        }
    });
}

#[cfg(not(windows))]
fn awake(_: &tauri::WebviewWindow, _: bool) {}

fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        app.state::<Core>().small.store(false, Ordering::Relaxed);
        awake(&w, true);
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

/// The library as it was saved. The copy from before is used when the file is damaged.
fn read_state(dir: &Path) -> Option<String> {
    ["library.json", "library.bak.json"].iter().find_map(|f| {
        let s = std::fs::read_to_string(dir.join(f)).ok()?;
        serde_json::from_str::<serde::de::IgnoredAny>(&s).ok().map(|_| s)
    })
}

/// Written beside the old file and then swapped in, so a power cut cannot leave half a library.
/// Two saves can be asked for at almost the same time, and they use the same files, so they go one after the other.
fn write_state(dir: &Path, state: &str) -> Res<()> {
    use std::io::Write;
    static ONE: std::sync::Mutex<()> = std::sync::Mutex::new(());
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    let whole = |s: &str| serde_json::from_str::<serde::de::IgnoredAny>(s).map_err(say);
    whole(state)?;
    let (file, new) = (dir.join("library.json"), dir.join("library.new.json"));
    let mut f = std::fs::File::create(&new).map_err(say)?;
    f.write_all(state.as_bytes()).and_then(|_| f.sync_all()).map_err(say)?;
    drop(f);
    // a damaged file never takes the place of the good copy
    if std::fs::read_to_string(&file).is_ok_and(|s| whole(&s).is_ok()) {
        std::fs::copy(&file, dir.join("library.bak.json")).map_err(say)?;
    }
    std::fs::rename(&new, &file).map_err(say)
}

/// The window may show the pictures that Steam saved, and nothing else from the disk.
fn let_pictures(app: &AppHandle) {
    if let Some(root) = steam::root() {
        let _ = app.asset_protocol_scope().allow_directory(root.join("appcache/librarycache"), true);
    }
}

#[derive(Serialize)]
struct Boot {
    state: Option<String>,
    pc: pc::Pc,
    accent: Option<String>,
    drives: Vec<pc::Drive>,
    here: Vec<(&'static str, String)>,
    screen: [u32; 3],
    /// every screen that is connected: width, height and refresh rate, the main one first
    screens: Vec<[u32; 3]>,
    version: &'static str,
    /// it came from the Microsoft Store, which brings the updates
    store: bool,
    tags: &'static [(u64, &'static str)],
    playing: Option<watch::Play>,
    /// whether there is a place for feedback to go
    say: bool,
    /// the name of this PC
    name: String,
}

#[tauri::command(async)]
fn boot(app: AppHandle, core: State<Core>) -> Res<Boot> {
    let_pictures(&app);
    let main = app.primary_monitor().ok().flatten();
    let screen = main.as_ref().map(|m| *m.size()).unwrap_or_default();
    let mut all = app.available_monitors().unwrap_or_default();
    all.sort_by_key(|m| main.as_ref().is_none_or(|p| p.position() != m.position()));
    Ok(Boot {
        state: read_state(&data(&app)?),
        pc: pc::read(),
        accent: pc::accent(),
        drives: pc::drives(),
        here: stores::here(&stores::Places { drives: pc::roots() }),
        screen: [screen.width, screen.height, pc::hertz(None)],
        // a screen that stands on its side is still played on in the wide way
        screens: all.iter().map(|m| [m.size().width.max(m.size().height), m.size().width.min(m.size().height), pc::hertz(m.name().map(|n| n.as_str()))]).collect(),
        version: env!("CARGO_PKG_VERSION"),
        store: packaged::on(),
        tags: &steam::TAGS,
        playing: core.playing.lock().unwrap().clone(),
        say: say::ready(),
        name: twin::pc_name(),
    })
}

#[tauri::command(async)]
fn save(app: AppHandle, state: String) -> Res<()> {
    write_state(&data(&app)?, &state)
}

#[derive(Serialize)]
struct Scan {
    games: Vec<found::Found>,
    drives: Vec<pc::Drive>,
    account: Option<steam::Account>,
    here: Vec<(&'static str, String)>,
}

#[tauri::command(async)]
fn scan(app: AppHandle, want: Vec<String>) -> Scan {
    let places = stores::Places { drives: pc::roots() };
    let mut games = stores::scan(&want, &places);
    let mut account = None;
    if let Some(root) = steam::root().filter(|_| want.iter().any(|w| w == "steam")) {
        let_pictures(&app);
        games.extend(steam::scan(&root));
        account = steam::account(&root);
    }
    Scan { games, drives: pc::drives(), account, here: stores::here(&places) }
}

#[tauri::command(async)]
fn achievements(id: String) -> Option<Vec<steam::Achievement>> {
    steam::achievements(&steam::root()?, &id)
}

#[tauri::command(async)]
fn drives() -> Vec<pc::Drive> {
    pc::drives()
}

#[tauri::command(async)]
fn accent() -> Option<String> {
    pc::accent()
}

#[tauri::command]
async fn page(app: AppHandle, url: String, max_age: u64) -> Res<net::Page> {
    /* on the threads kept for waiting, so that many pages can be asked for at once on any PC */
    let cache = data(&app)?.join("cache");
    tauri::async_runtime::spawn_blocking(move || net::get(&cache, &url, max_age)).await.map_err(|e| e.to_string())?
}

/// The system's file window, tied to the app's so that a second one cannot open behind it.
fn files(app: &AppHandle) -> tauri_plugin_dialog::FileDialogBuilder<tauri::Wry> {
    let d = app.dialog().file();
    match app.get_webview_window("main") {
        Some(w) => d.set_parent(&w),
        None => d,
    }
}

#[tauri::command(async)]
fn pick_folder(app: AppHandle) -> Option<String> {
    Some(files(&app).blocking_pick_folder()?.into_path().ok()?.to_string_lossy().into())
}

/// A library larger than this is not a library.
const LIBRARY: u64 = 200 << 20;

/// Saves the whole library where the owner says, to be opened on another PC.
#[tauri::command(async)]
fn move_out(app: AppHandle, name: String, text: String) -> Res<Option<String>> {
    serde_json::from_str::<serde::de::IgnoredAny>(&text).map_err(say)?;
    let Some(to) = files(&app).set_file_name(name).add_filter("Requeue library", &["json"]).blocking_save_file() else { return Ok(None) };
    let to = to.into_path().map_err(say)?;
    std::fs::write(&to, text).map_err(|e| format!("It could not be saved there: {e}"))?;
    Ok(Some(to.to_string_lossy().into()))
}

/// The text of a library file that the owner picks. The page says what is in it before anything changes.
#[tauri::command(async)]
fn move_in(app: AppHandle) -> Res<Option<String>> {
    let Some(from) = files(&app).add_filter("Requeue library", &["json"]).blocking_pick_file() else { return Ok(None) };
    read_library(&from.into_path().map_err(say)?).map(Some)
}

fn read_library(from: &Path) -> Res<String> {
    if std::fs::metadata(from).map_err(say)?.len() > LIBRARY {
        return Err("This file is too large to be a library".into());
    }
    let s = std::fs::read_to_string(from).map_err(|_| "This is not a library file from Requeue")?;
    let s = s.trim_start_matches('\u{feff}');
    serde_json::from_str::<serde::de::IgnoredAny>(s).map(|_| s.to_owned()).map_err(|_| "This is not a library file from Requeue".into())
}

/// Puts a library from another PC in place of this one. The one that was here is kept beside it first.
#[tauri::command(async)]
fn move_here(app: AppHandle, state: String) -> Res<()> {
    swap_library(&data(&app)?, &state)
}

fn swap_library(dir: &Path, state: &str) -> Res<()> {
    serde_json::from_str::<serde::de::IgnoredAny>(state).map_err(say)?;
    if let Some(now) = read_state(dir) {
        let at = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs());
        std::fs::write(dir.join(format!("library before moving {at}.json")), now).map_err(say)?;
    }
    write_state(dir, state)
}

#[derive(Serialize)]
struct Picked {
    file: String,
    name: String,
    /// The game's own folder, or only the file when its folder holds other things too.
    path: String,
    folder: String,
    kind: &'static str,
    size: u64,
    names: Vec<String>,
    app: String,
}

#[tauri::command]
async fn steam_library(app: AppHandle, sign_in: bool) -> Res<Option<account::Library>> {
    tauri::async_runtime::spawn_blocking(move || account::read(&app, sign_in)).await.map_err(say)?
}

#[tauri::command]
async fn steam_wish(app: AppHandle, changes: Vec<(u32, bool)>) -> Res<Option<Vec<u32>>> {
    tauri::async_runtime::spawn_blocking(move || account::wish(&app, &changes)).await.map_err(say)?
}

#[tauri::command]
async fn steam_replay(app: AppHandle, year: u16) -> Res<Option<account::Replay>> {
    tauri::async_runtime::spawn_blocking(move || account::replay(&app, year)).await.map_err(say)?
}

/// Achievements of GOG, Epic, EA, Ubisoft or Xbox games. With `sign_in` the store's own page opens for the owner.
#[tauri::command]
async fn store_read(app: AppHandle, store: String, games: Vec<signin::Want>, how: Option<String>, pasted: Option<String>) -> Res<Option<signin::Got>> {
    let dir = data(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let how = match (how.as_deref(), &pasted) {
            (_, Some(t)) => signin::How::Pasted(t),
            (Some("window"), _) => signin::How::Window,
            (Some("browser"), _) => signin::How::Browser,
            _ => signin::How::Quiet,
        };
        signin::read(&app, &dir, &store, &games, how)
    }).await.map_err(say)?
}

/// Opens a store's sign-in in the owner's own browser.
#[tauri::command(async)]
fn store_page(store: String) -> Res<()> {
    start(&signin::browser(&store)?, "", None)
}

/// Stops waiting for a sign-in.
#[tauri::command(async)]
fn store_stop(app: AppHandle, store: String) -> Res<()> {
    if store == "steam" {
        account::stop(&app);
        return Ok(());
    }
    signin::stop(&app, &store)
}

#[tauri::command]
async fn store_forget(app: AppHandle, store: String) -> Res<()> {
    let dir = data(&app)?;
    tauri::async_runtime::spawn_blocking(move || signin::forget(&app, &dir, &store)).await.map_err(say)?
}

/// Games of the Xbox app that were played on this PC, also the ones that were removed.
#[tauri::command(async)]
fn xbox_past() -> Vec<xbox::Trace> {
    xbox::traces(&pc::roots())
}

/// What the PC remembers of these games from before Requeue.
#[tauri::command(async)]
fn history(games: Vec<watch::Target>) -> history::Past {
    history::read(steam::root().as_deref(), &games)
}

fn places(app: &AppHandle) -> book::Places {
    book::Places::here(app.path().document_dir().ok())
}

fn launchers() -> book::Launchers {
    let (steam, accounts) = steam::root().map(|r| steam::mine(&r)).unwrap_or_default();
    book::Launchers { steam, accounts }
}

/// Where these games keep their saves, and when they last wrote one.
#[tauri::command(async)]
fn saves(app: AppHandle, games: Vec<book::Ask>) -> Res<std::collections::HashMap<String, book::Save>> {
    Ok(book::saves(&book::open(&data(&app)?)?, &places(&app), &games))
}

/// Where copies of saves go when the owner chose no other folder.
fn copies_home(app: &AppHandle, to: &str) -> Res<PathBuf> {
    let p = PathBuf::from(to);
    if p.is_absolute() {
        // never made here: its drive may be unplugged
        return if p.is_dir() { Ok(p) } else { Err("The folder for save backups is not there. Is its drive connected?".into()) };
    }
    Ok(app.path().document_dir().or_else(|_| app.path().home_dir()).map_err(say).map(|d| named(&d, " save backups"))?)
}

/// A folder of our own in the owner's folders. The app was called Loadout until 0.3.17, and what that one kept stays where it is.
fn named(home: &Path, rest: &str) -> PathBuf {
    let old = home.join(format!("Loadout{rest}"));
    if old.is_dir() { old } else { home.join(format!("Requeue{rest}")) }
}

#[derive(Serialize)]
struct Copies {
    folder: String,
    games: std::collections::HashMap<String, Vec<backup::Kept>>,
}

/// The copies that these games have.
#[tauri::command(async)]
fn backups(app: AppHandle, games: Vec<book::Ask>, to: String) -> Res<Copies> {
    let Ok(to) = copies_home(&app, &to) else { return Ok(Copies { folder: to, games: Default::default() }) };
    let games = games.into_iter().map(|g| (backup::kept(&to, g.kept()), g.id)).map(|(k, id)| (id, k)).filter(|g| !g.1.is_empty()).collect();
    Ok(Copies { folder: to.to_string_lossy().into(), games })
}

/// Copies one game's saves. Nothing when they did not change since the last copy.
#[tauri::command(async)]
fn backup_make(app: AppHandle, game: book::Ask, to: String, label: String, auto: bool) -> Res<Option<backup::Kept>> {
    let (to, places) = (copies_home(&app, &to)?, places(&app));
    let roots = book::roots(&book::open(&data(&app)?)?, &places, std::slice::from_ref(&game)).remove(&game.id).unwrap_or_default();
    backup::make(&places.of_game(game.steam, &game.dir), base(&game), &roots, game.kept(), &to, &backup::How { label: &label, most: if auto { backup::AUTO } else { backup::MOST }, spare: "" })
}

/// Puts a copy back, after a copy of what is there now.
#[tauri::command(async)]
fn backup_restore(app: AppHandle, game: book::Ask, to: String, folder: String, label: String) -> Res<u32> {
    let (home, places) = (copies_home(&app, &to)?, places(&app));
    let roots = book::roots(&book::open(&data(&app)?)?, &places, std::slice::from_ref(&game)).remove(&game.id).unwrap_or_default();
    if roots.iter().any(|r| r.exists()) {
        match backup::make(&places.of_game(game.steam, &game.dir), base(&game), &roots, game.kept(), &home, &backup::How { label: &label, most: backup::MOST, spare: &folder }) {
            Err(e) if !e.starts_with("No saves") => return Err(format!("Nothing was restored. {e}")),
            _ => {}
        }
    }
    backup::restore(&places.of_game(game.steam, &game.dir), base(&game), game.kept(), &home, &folder)
}

fn base(g: &book::Ask) -> Option<&Path> {
    Some(Path::new(&g.dir)).filter(|d| d.is_absolute() && d.is_dir())
}

/// Every game that left saves on this PC, also one that is gone. The ones that belong to a launcher are only counted.
#[tauri::command(async)]
fn saves_left(app: AppHandle) -> Res<book::Lefts> {
    let _ = app.emit("left", ("list", 0, 1, ""));
    let list = book::open(&data(&app)?)?;
    let (places, own) = (places(&app), launchers());
    let tell = |part: &str, at: usize, of: usize, name: &str| {
        let _ = app.emit("left", (part, at, of, name));
    };
    let mut all = book::left(&list, &places, &own, tell);
    for p in places.others() {
        all.join(book::left(&list, &p, &own, tell));
    }
    Ok(all)
}

/// Games by name, from a list that also has the ones no store sells now.
#[tauri::command(async)]
fn book_search(app: AppHandle, q: String) -> Res<Vec<book::Hit>> {
    Ok(book::search(&book::open(&data(&app)?)?, &q))
}

/// The owner's IsThereAnyDeal key: `None` asks if there is one, an empty text forgets it. The key itself never comes back.
#[tauri::command(async)]
fn deals_key(app: AppHandle, key: Option<String>) -> Res<bool> {
    deals::keep(&data(&app)?, key.as_deref())
}

/// What the stores ask for these games of Steam's, or today's deals of one store.
#[tauri::command(async)]
fn deals_read(app: AppHandle, apps: Vec<u32>, shop: Option<String>, country: String) -> Res<Vec<deals::Deal>> {
    let Some(key) = deals::key(&data(&app)?) else { return Ok(vec![]) };
    match shop {
        Some(s) => deals::list(&key, &s, &country),
        None => deals::prices(&key, &apps, &country),
    }
}

/// Steam's number for each of these names, 0 when it is not sure.
#[tauri::command(async)]
fn book_named(app: AppHandle, names: Vec<String>) -> Res<Vec<u32>> {
    Ok(book::named(&book::open(&data(&app)?)?, &names))
}

#[tauri::command(async)]
fn local_unlocks(app: AppHandle, steam: u32, dir: String) -> marks::Got {
    if steam > 0 { marks::files(&places(&app).of_game(steam, &dir), steam, &dir) } else { Default::default() }
}

/// When the achievements file or the save of a local game was last written. Asked while the game runs.
#[tauri::command(async)]
fn local_stamp(app: AppHandle, steam: u32, dir: String, save: PathBuf) -> u64 {
    marks::stamp(&places(&app).of_game(steam, &dir), steam, &dir, &save)
}

/// Which of these achievements the game's own save names as unlocked.
#[tauri::command(async)]
fn save_unlocks(dir: PathBuf, ids: Vec<String>) -> Vec<String> {
    if dir.is_absolute() { marks::saved(&dir, &ids) } else { vec![] }
}

#[tauri::command]
async fn steam_forget(app: AppHandle) -> Res<()> {
    account::forget(&app)
}

/// One game: the program or the setup that the owner chose, measured with its folder.
#[tauri::command(async)]
fn pick_game(app: AppHandle) -> Option<Picked> {
    let kinds: &[&str] = if cfg!(windows) { &["exe", "lnk", "url", "bat", "msi", "iso", "zip", "rar", "7z"] } else { &["exe", "sh", "AppImage", "x86_64", "msi", "iso", "zip", "rar", "7z"] };
    let mut d = files(&app).add_filter("Games and setup files", kinds);
    if cfg!(not(windows)) {
        d = d.add_filter("All files", &["*"]);
    }
    let p = d.blocking_pick_file()?.into_path().ok()?;
    let name = p.file_name()?.to_string_lossy().to_string();
    let n = name.to_lowercase();
    let setup = found::file_kind(&p) == Some("setup");
    let dir = p.parent()?.to_path_buf();
    // a folder that holds many games would give a wrong size, so only the file is counted then
    let own = found::list(&dir).iter().filter(|x| x.extension().is_some_and(|e| e.eq_ignore_ascii_case("exe")) && !found::is_helper(&x.to_string_lossy())).count() <= 3 && dir.parent().is_some();
    let shortcut = n.ends_with(".lnk") || n.ends_with(".url");
    let size = if own && !shortcut { found::folder_size(&dir) } else { p.metadata().ok()?.len() };
    let whole = own && !setup && !shortcut;
    let (names, app) = found::names_in(own.then_some(dir.as_path()), Some(&p));
    Some(Picked { names, app, file: p.to_string_lossy().into(), path: if whole { &dir } else { &p }.to_string_lossy().into(), folder: dir.file_name().unwrap_or_default().to_string_lossy().into(), name, kind: if setup { "setup" } else { "installed" }, size })
}

#[tauri::command(async)]
fn look(app: AppHandle, dir: String) -> Res<Vec<found::Child>> {
    let p = Path::new(&dir);
    if !p.is_dir() {
        return Err(format!("{dir} is not there"));
    }
    Ok(found::look(p, |at, of, name| {
        let _ = app.emit("look", (&dir, at, of, name));
    }))
}

/// Which of these places are gone. Places on a drive that is not connected are not asked about.
#[tauri::command(async)]
fn missing(paths: Vec<String>) -> Vec<String> {
    paths.into_iter().filter(|p| !Path::new(p).exists()).collect()
}

/// The folder of Playnite's data, when it is on this PC.
#[tauri::command(async)]
fn playnite_here() -> Option<PathBuf> {
    playnite::here()
}

/// Every game that Playnite knows. The page hears how far it is, as `playnite` with a number out of another.
#[tauri::command(async)]
fn playnite_read(app: AppHandle, dir: String) -> Res<playnite::Library> {
    playnite::read(Path::new(&dir), |at, of| {
        let _ = app.emit("playnite", (at, of));
    })
}

const LINKS: [&str; 14] = [
    "https:", "steam:", "com.epicgames.launcher:", "goggalaxy:", "uplay:", "origin2:", "link2ea:", "battlenet:", "ms-windows-store:", "ms-settings:", "msgamingapp:", "msxbox:",
    "heroic:", "shell:AppsFolder\\",
];

fn start(target: &str, args: &str, dir: Option<&Path>) -> Res<()> {
    #[cfg(windows)]
    {
        use windows::core::{w, HSTRING, PCWSTR};
        use windows::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
        let (t, a) = (HSTRING::from(target), HSTRING::from(args));
        let d = dir.map(|d| HSTRING::from(d.as_os_str()));
        let r = unsafe { ShellExecuteW(None, w!("open"), &t, &a, d.as_ref().map_or(PCWSTR::null(), |d| PCWSTR(d.as_ptr())), SW_SHOWNORMAL) };
        if r.0 as usize > 32 { Ok(()) } else { Err(format!("Windows could not open {target}")) }
    }
    #[cfg(not(windows))]
    {
        let p = Path::new(target);
        let mut c = if wine::is_program(p) {
            wine::command(p)?
        } else if p.is_file() {
            std::process::Command::new(target)
        } else {
            let mut c = std::process::Command::new("xdg-open");
            c.arg(target);
            c
        };
        if !args.is_empty() {
            c.args(args.split(' '));
        }
        if let Some(d) = dir {
            c.current_dir(d);
        }
        wine::outside(&mut c);
        c.spawn().map(|_| ()).map_err(say)
    }
}

#[tauri::command(async)]
fn old_art(games: Vec<old::Ask>) -> Vec<Option<old::Old>> {
    old::art(&games)
}

#[tauri::command(async)]
fn old_search(q: String) -> Vec<old::Old> {
    old::search(&q)
}

/// The file that Run setup opens, for each kept path. Empty when there is none, such as a folder of zips.
#[tauri::command(async)]
fn setup_files(paths: Vec<String>) -> Vec<String> {
    paths.iter().map(|p| found::setup_of(Path::new(p)).map(|f| f.to_string_lossy().into()).unwrap_or_default()).collect()
}

/// Opens a guide or a help page in a window of the app.
#[tauri::command(async)]
fn reader(app: AppHandle, url: String, title: String) -> Res<()> {
    reader::open(&app, &url, &title, |u| drop(start(u, "", None)))
}

/// Opens a launcher link, a web page, or a game's own program.
#[tauri::command(async)]
fn launch(target: String) -> Res<()> {
    if LINKS.iter().any(|l| target.starts_with(l)) {
        return start(&target, "", None);
    }
    let (file, args) = target.split_once('|').unwrap_or((&target, ""));
    let p = Path::new(file);
    if !p.is_absolute() || !p.is_file() {
        return Err(format!("{file} is not there"));
    }
    start(file, args, p.parent())
}

#[tauri::command(async)]
fn open_folder(path: String) -> Res<()> {
    let p = Path::new(&path);
    let dir = if p.is_file() { p.parent().unwrap_or(p) } else { p };
    if !dir.is_dir() {
        return Err(format!("{path} is not there"));
    }
    start(&dir.to_string_lossy(), "", None)
}

/// Keeps a picture that the page drew in the Pictures folder, and says where. Only a real PNG gets in, and nothing is replaced.
#[tauri::command(async)]
fn picture_keep(app: AppHandle, name: String, data: String) -> Res<String> {
    let dir = app.path().picture_dir().or_else(|_| app.path().home_dir()).map_err(say).map(|d| named(&d, ""))?;
    keep_picture(&dir, &name, &epic::base64(data.as_bytes())).map(|p| p.to_string_lossy().into_owned())
}

fn keep_picture(dir: &Path, name: &str, png: &[u8]) -> Res<PathBuf> {
    use std::io::Write;
    if !png.starts_with(b"\x89PNG\r\n\x1a\n") || png.len() > 40_000_000 {
        return Err("This is not a picture".into());
    }
    let stem: String = name.trim_end_matches(".png").chars().filter(|c| c.is_ascii_alphanumeric() || *c == ' ').take(60).collect();
    let stem = if stem.trim().is_empty() { "Requeue" } else { stem.trim() };
    std::fs::create_dir_all(dir).map_err(say)?;
    for n in 1..1000 {
        let to = dir.join(if n == 1 { format!("{stem}.png") } else { format!("{stem} {n}.png") });
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&to) {
            Ok(mut f) => return f.write_all(png).map(|_| to).map_err(say),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(say(e)),
        }
    }
    Err("There are too many pictures with this name".into())
}

#[tauri::command]
fn watch_for(core: State<Core>, games: Vec<watch::Target>, background: bool) {
    *core.targets.lock().unwrap() = games.into();
    core.background.store(background, Ordering::Relaxed);
}

#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) -> Res<()> {
    app.notification().builder().title(title).body(body).show().map_err(say)
}

#[tauri::command(async)]
fn at_login(app: AppHandle, on: Option<bool>) -> Res<bool> {
    #[cfg(windows)]
    if packaged::on() {
        return packaged::at_login(on);
    }
    use tauri_plugin_autostart::ManagerExt;
    let a = app.autolaunch();
    match on {
        Some(true) => a.enable().map_err(say)?,
        Some(false) => a.disable().map_err(say)?,
        None => {}
    }
    a.is_enabled().map_err(say)
}

/// While a game runs, its achievement file is checked, and the window hears about it only when it changed.
fn follow(app: AppHandle, core_targets: watch::Targets) {
    let mut seen: Option<(String, Option<std::time::SystemTime>)> = None;
    watch::run(core_targets.clone(), move |e| {
        let core = app.state::<Core>();
        let stamp = |id: &str| {
            let steam = core_targets.lock().unwrap().iter().find(|t| t.id == id).map(|t| t.steam.clone()).filter(|s| !s.is_empty())?;
            steam::stats_file(&steam::root()?, &steam)?.metadata().ok()?.modified().ok()
        };
        match e {
            watch::Event::Start(p) => {
                seen = Some((p.id.clone(), stamp(&p.id)));
                *core.playing.lock().unwrap() = Some(p.clone());
                let _ = app.emit("play-start", p);
            }
            watch::Event::Tick(p) => {
                let now = stamp(&p.id);
                if seen.as_ref().is_some_and(|(id, t)| *id == p.id && *t != now) {
                    seen = Some((p.id.clone(), now));
                    let _ = app.emit("achievements", &p.id);
                }
                *core.playing.lock().unwrap() = Some(p.clone());
                let _ = app.emit("play-tick", p);
            }
            watch::Event::Stop(p) => {
                *core.playing.lock().unwrap() = None;
                let _ = app.emit("play-stop", p);
            }
        }
    });
}

/// The newest version, when there is one that is newer than this.
#[tauri::command(async)]
fn update_look() -> Res<Option<update::Release>> {
    update::look()
}

/// Downloads a version and checks its signature. `auto` puts it in when the app closes.
#[tauri::command(async)]
fn update_get(app: AppHandle, core: State<Core>, auto: bool) -> Res<Option<update::Ready>> {
    let Some(r) = update::look()? else { return Ok(None) };
    let mut last = 0;
    let got = update::get(&data(&app)?, &r, |at, of| {
        if at - last > 1 << 20 || at == of {
            last = at;
            let _ = app.emit("update", (at, of));
        }
    })?;
    core.update_on_exit.store(auto, Ordering::Relaxed);
    Ok(Some(got))
}

#[tauri::command(async)]
fn update_ready(app: AppHandle, core: State<Core>, auto: bool) -> Res<Option<update::Ready>> {
    let r = update::ready(&data(&app)?);
    core.update_on_exit.store(auto && r.is_some(), Ordering::Relaxed);
    Ok(r)
}

/// Closes the app, puts the new version in, and opens it again. Never while a game is running.
#[tauri::command(async)]
fn update_now(app: AppHandle, core: State<Core>, quiet: bool) -> Res<()> {
    if core.playing.lock().unwrap().is_some() {
        return Err("A game is running".into());
    }
    core.update_on_exit.store(false, Ordering::Relaxed);
    update::apply(&data(&app)?, true, quiet)?;
    app.exit(0);
    Ok(())
}

fn crash_file() -> PathBuf {
    std::env::temp_dir().join("Requeue error.txt")
}

/// `Requeue --report file.json` writes what the app can see on this PC, for finding out why a game is missing.
fn report(to: &str, saves: serde_json::Value) -> std::io::Result<()> {
    let place = stores::Places { drives: pc::roots() };
    let all = ["epic", "xbox", "gog", "ubisoft", "ea", "battlenet", "rockstar", "riot", "itch"].map(String::from);
    let v = serde_json::json!({
        "version": env!("CARGO_PKG_VERSION"), "pc": pc::read(), "hertz": pc::hertz(None), "accent": pc::accent(), "drives": pc::drives(),
        "here": stores::here(&place), "steam": steam::root().map(|r| steam::scan(&r)), "steam files": steam::root().map(|r| steam::seen(&r)), "epic files": epic::seen(&epic::Dirs::here()), "battle.net files": battlenet::seen(&battlenet::files()), "others": stores::scan(&all, &place),
        "saves without a time": saves, "sign-ins": signin::wrong(), "itch.io": net::itch_wrong(), "crash": std::fs::read_to_string(crash_file()).ok(),
    });
    std::fs::write(to, serde_json::to_string_pretty(&v).unwrap_or_default())
}

/// The same report from Settings. It goes to Downloads, and its folder opens.
#[tauri::command(async)]
fn report_here(app: AppHandle) -> Res<String> {
    let dir = app.path().download_dir().or_else(|_| app.path().home_dir()).map_err(say)?;
    let to = dir.join("Requeue report.json");
    let none: serde_json::Map<_, _> = book::open(&data(&app)?).map(|b| book::left(&b, &places(&app), &launchers(), |_, _, _, _| {}).games).unwrap_or_default().into_iter().filter(|l| l.save.played.is_none()).take(80).map(|l| (l.name, hours::looks(Path::new(&l.save.dir)).into())).collect();
    report(&to.to_string_lossy(), none.into()).map_err(say)?;
    let _ = start(&dir.to_string_lossy(), "", None);
    Ok(to.to_string_lossy().into())
}

/// The window is drawn by a part of Windows that a few older PCs do not have. The owner gets it from Microsoft: Requeue downloads no programs but its own updates.
#[cfg(windows)]
fn no_webview() {
    use windows::core::w;
    use windows::Win32::UI::WindowsAndMessaging::{MessageBoxW, IDOK, MB_ICONINFORMATION, MB_OKCANCEL};
    let text = w!("Requeue needs Microsoft Edge WebView2, a free part of Windows that this PC does not have.\n\nPress OK to open its page on Microsoft's site. Install it, then open Requeue again.");
    if unsafe { MessageBoxW(None, text, w!("Requeue"), MB_OKCANCEL | MB_ICONINFORMATION) } == IDOK {
        let _ = start("https://developer.microsoft.com/microsoft-edge/webview2/", "", None);
    }
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if let [_, flag, to] = &args[..] {
        if flag == "--report" {
            if let Err(e) = report(to, serde_json::Value::Null) {
                eprintln!("{to}: {e}");
            }
            return;
        }
    }
    // a crash leaves its reason behind, and the report from Settings picks it up
    std::panic::set_hook(Box::new(|e| {
        eprintln!("{e}");
        let _ = std::fs::write(crash_file(), format!("Requeue {}\n{e}\n", env!("CARGO_PKG_VERSION")));
    }));
    #[cfg(windows)]
    if tauri::webview_version().is_err() {
        return no_webview();
    }
    let hidden = args.iter().any(|a| a == "--hidden") || packaged::by_login();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec!["--hidden"])))
        .manage(Core::default())
        .invoke_handler(tauri::generate_handler![
            boot, save, move_out, move_in, move_here, say::say, scan, achievements, steam_library, steam_wish, steam_forget, drives, accent, page, pick_folder, pick_game, look, missing, launch, reader, open_folder, watch_for, notify, at_login, report_here,
            frame::win, frame::win_place, frame::win_fit, update_look, update_get, update_ready, update_now,
            steam_replay, history, saves, saves_left, book_search, book_named, local_unlocks, save_unlocks, local_stamp, deals_key, deals_read, picture_keep, setup_files, old_art, old_search, store_read, store_page, store_stop, store_forget, xbox_past, playnite_here, playnite_read, backups, backup_make, backup_restore,
            twin::twin_read, twin::twin_write, widget::widget_set, widget::widget_get, widget::widget_size, widget::widget_place, widget::widget_do
        ])
        .on_window_event(|w, e| {
            if w.label() == widget::NAME {
                match e {
                    WindowEvent::Moved(p) => widget::moved(w.app_handle(), p.x, p.y),
                    WindowEvent::Focused(false) => widget::keep(w.app_handle()),
                    // Alt+F4 would leave a switch in Settings that says it is there
                    WindowEvent::CloseRequested { api, .. } => api.prevent_close(),
                    _ => {}
                }
                return;
            }
            let Some(page) = w.get_webview_window("main").filter(|_| w.label() == "main") else { return };
            let core = w.state::<Core>();
            match e {
                // the widget alone does not keep the app open
                WindowEvent::CloseRequested { .. } if !core.background.load(Ordering::Relaxed) => w.app_handle().exit(0),
                WindowEvent::CloseRequested { api, .. } if core.background.load(Ordering::Relaxed) => {
                    api.prevent_close();
                    let _ = w.hide();
                    core.small.store(true, Ordering::Relaxed);
                    awake(&page, false);
                }
                WindowEvent::Resized(_) | WindowEvent::Focused(true) => {
                    frame::moved(&page);
                    let _ = page.emit_to("main", "win", if w.is_maximized().unwrap_or(false) { "max" } else { "normal" });
                    let small = w.is_minimized().unwrap_or(false) || !w.is_visible().unwrap_or(true);
                    if core.small.swap(small, Ordering::Relaxed) != small {
                        awake(&page, !small);
                    }
                }
                _ => {}
            }
        })
        .setup(move |app| {
            let h = app.handle().clone();
            let open = MenuItem::with_id(app, "open", "Open Requeue", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let tray = TrayIconBuilder::new()
                .tooltip("Requeue")
                .menu(&Menu::with_items(app, &[&open, &quit])?)
                .show_menu_on_left_click(false)
                // this hears every menu of the app, the widget's too
                .on_menu_event(|app, e| match e.id().as_ref() {
                    "quit" => app.exit(0),
                    "open" => show(app),
                    other => {
                        widget::chosen(app, other);
                    }
                })
                .on_tray_icon_event(|t, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                        show(t.app_handle());
                    }
                });
            let tray = match app.default_window_icon() {
                Some(i) => tray.icon(i.clone()),
                None => tray,
            };
            // some Linux desktops have no tray; the app works without it
            if let Err(e) = tray.build(app) {
                eprintln!("No tray icon: {e}");
            }
            if !hidden {
                show(&h);
            } else if let Some(w) = h.get_webview_window("main") {
                h.state::<Core>().small.store(true, Ordering::Relaxed);
                awake(&w, false);
            }
            if let Ok(d) = data(&h) {
                std::thread::spawn(move || net::tidy(&d.join("cache")));
            }
            follow(h, app.state::<Core>().targets.clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Requeue could not start")
        .run(|app, e| {
            if let RunEvent::Exit = e {
                widget::keep(app);
                let core = app.state::<Core>();
                // never while a game is running: it goes in the next time the app closes
                if core.update_on_exit.load(Ordering::Relaxed) && core.playing.lock().unwrap().is_none() {
                    let _ = data(app).and_then(|d| update::apply(&d, false, true));
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    #[test]
    fn a_picture_is_kept_beside_the_last_one() {
        let t = Tmp::new("pics");
        let png = b"\x89PNG\r\n\x1a\n....";
        let a = keep_picture(&t.0, "../../Requeue 2026.png", png).unwrap();
        let b = keep_picture(&t.0, "Requeue 2026.png", png).unwrap();
        assert_eq!((a, b), (t.0.join("Requeue 2026.png"), t.0.join("Requeue 2026 2.png")));
        assert!(keep_picture(&t.0, "x.png", b"MZ").is_err());
    }

    #[test]
    fn a_damaged_library_falls_back_to_the_copy() {
        let t = Tmp::new("state");
        write_state(&t.0, r#"{"v":1}"#).unwrap();
        write_state(&t.0, r#"{"v":2}"#).unwrap();
        assert!(write_state(&t.0, "{broken").is_err());
        assert_eq!(read_state(&t.0).unwrap(), r#"{"v":2}"#);
        t.put("library.json", "{\"v\":");
        assert_eq!(read_state(&t.0).unwrap(), r#"{"v":1}"#);
        // the damaged file is not kept as the copy
        write_state(&t.0, r#"{"v":3}"#).unwrap();
        assert_eq!(std::fs::read_to_string(t.0.join("library.bak.json")).unwrap(), r#"{"v":1}"#);
    }

    #[test]
    fn a_library_from_another_pc_keeps_the_one_here() {
        let t = Tmp::new("moving");
        write_state(&t.0, r#"{"v":1}"#).unwrap();
        assert!(swap_library(&t.0, "nothing").is_err());
        assert_eq!(read_state(&t.0).unwrap(), r#"{"v":1}"#);
        swap_library(&t.0, r#"{"v":9}"#).unwrap();
        assert_eq!(read_state(&t.0).unwrap(), r#"{"v":9}"#);
        let old = std::fs::read_dir(&t.0).unwrap().flatten().find(|f| f.file_name().to_string_lossy().starts_with("library before moving")).unwrap();
        assert_eq!(std::fs::read_to_string(old.path()).unwrap(), r#"{"v":1}"#);
        assert_eq!(read_library(&t.put("moved.json", "\u{feff}{\"v\":2}")).unwrap(), "{\"v\":2}");
        assert!(read_library(&t.put("photo.json", "not a library")).is_err());
    }

    #[test]
    fn saves_at_the_same_time_leave_a_whole_library() {
        let t = Tmp::new("race");
        let big = "x".repeat(400_000);
        std::thread::scope(|s| {
            for n in 0..8 {
                let (dir, big) = (&t.0, &big);
                s.spawn(move || write_state(dir, &format!(r#"{{"v":{n},"t":"{big}"}}"#)).unwrap());
            }
        });
        assert!(serde_json::from_str::<serde_json::Value>(&std::fs::read_to_string(t.0.join("library.json")).unwrap()).is_ok());
    }

    #[test]
    fn only_opens_what_it_should() {
        for x in ["javascript:alert(1)", "file:///etc/passwd", "cmd.exe", "../../x.exe", "http://a.example"] {
            assert!(launch(x.into()).is_err(), "{x}");
        }
    }
}

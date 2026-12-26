//! Achievements of GOG, Epic, EA, Ubisoft and Xbox, through one sign-in on each store's own page in a window of its own.
//! The password goes to the store only. What the store gives the page to work with stays in memory, is never written down,
//! and is sent back to that same store and nowhere else.

use crate::epic::base64;
use crate::found::{str_of, Found};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
use std::sync::{mpsc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
enum Store {
    Gog,
    Epic,
    Ea,
    Ubisoft,
    Xbox,
}
use Store::*;

const UBI_APP: &str = "f68a4bb5-608a-4ff2-8123-be8ef797e0a6";
const XBOX_LOGIN: &str = "https://www.xbox.com/auth/msa?action=logIn&returnUrl=https%3A%2F%2Fwww.xbox.com%2Fen-US%2F&ru=https%3A%2F%2Fwww.xbox.com%2Fen-US%2F";
const EA_TOKEN: &str = "/connect/auth?client_id=ORIGIN_JS_SDK&response_type=token&redirect_uri=nucleus:rest&prompt=none";

impl Store {
    fn of(name: &str) -> Result<Self, String> {
        Ok(match name {
            "gog" => Gog,
            "epic" => Epic,
            "ea" => Ea,
            "ubisoft" => Ubisoft,
            "xbox" => Xbox,
            _ => return Err("Loadout has no sign-in for this launcher".into()),
        })
    }
    fn name(self) -> &'static str {
        match self {
            Gog => "GOG",
            Epic => "Epic Games",
            Ea => "EA",
            Ubisoft => "Ubisoft",
            Xbox => "Xbox",
        }
    }
    fn window(self) -> &'static str {
        match self {
            Gog => "store-gog",
            Epic => "store-epic",
            Ea => "store-ea",
            Ubisoft => "store-ubisoft",
            Xbox => "store-xbox",
        }
    }
    fn login(self) -> String {
        match self {
            Gog => "https://www.gog.com/account/".into(),
            Epic => "https://www.epicgames.com/id/login?redirectUrl=https%3A%2F%2Fstore.epicgames.com%2Fen-US%2F".into(),
            Ea => "https://www.ea.com/login".into(),
            Ubisoft => format!("https://connect.ubisoft.com/login?appId={UBI_APP}&genomeId=954e66a0-be1b-4aa0-9690-fb75201e4e9e&lang=en-US&nextUrl=https%3A%2F%2Fconnect.ubisoft.com%2Fsdk.html"),
            Xbox => XBOX_LOGIN.into(),
        }
    }
    /// A page of the store that opens without asking anything.
    fn quiet(self) -> &'static str {
        match self {
            Gog => "https://www.gog.com/account/",
            Epic => "https://store.epicgames.com/en-US/",
            Ea => "https://accounts.ea.com/connect/auth?client_id=ORIGIN_JS_SDK&response_type=token&redirect_uri=nucleus:rest&prompt=none",
            Ubisoft => "https://connect.ubisoft.com/sdk.html",
            // Xbox lets a known owner through this same page without a question
            Xbox => XBOX_LOGIN,
        }
    }
    /// The one address whose page may answer.
    fn origin(self) -> &'static str {
        match self {
            Gog => "https://www.gog.com",
            Epic => "https://store.epicgames.com",
            Ea => "https://accounts.ea.com",
            Ubisoft => "https://connect.ubisoft.com",
            Xbox => "https://www.xbox.com",
        }
    }
    fn sites(self) -> &'static [&'static str] {
        match self {
            Gog => &["https://www.gog.com/", "https://login.gog.com/", "https://menu.gog.com/", "https://auth.gog.com/"],
            Epic => &["https://store.epicgames.com/", "https://www.epicgames.com/"],
            Ea => &["https://accounts.ea.com/", "https://www.ea.com/", "https://signin.ea.com/"],
            Ubisoft => &["https://connect.ubisoft.com/", "https://public-ubiservices.ubi.com/"],
            Xbox => &["https://www.xbox.com/", "https://account.xbox.com/", "https://login.live.com/", "https://login.microsoftonline.com/"],
        }
    }
}

/// What the store's page works with. It has no `Debug`, so it cannot end up in a report.
#[derive(Clone, Default)]
struct Session {
    token: String,
    user: String,
    id: String,
    until: u64,
}

static KNOWN: Mutex<Option<HashMap<Store, Session>>> = Mutex::new(None);
static ONE: Mutex<()> = Mutex::new(());
/// The last few things that went wrong, for the report from Settings. Never an address with something private in it.
static WRONG: Mutex<Vec<String>> = Mutex::new(Vec::new());

fn hold<T>(m: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn wrong() -> Vec<String> {
    hold(&WRONG).clone()
}

fn note(s: Store, e: &str) {
    let mut w = hold(&WRONG);
    w.push(format!("{}: {e}", s.name()));
    let n = w.len().saturating_sub(20);
    w.drain(..n);
}

/// Unix seconds, 0 when there is no date.
fn unix(t: &str) -> u64 {
    crate::epic::unix(t).unwrap_or(0)
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

#[derive(Debug, PartialEq)]
enum Bad {
    /// The store does not know the owner any more.
    Out,
    /// The store has nothing about this game.
    None,
    Other(String),
}

#[derive(Debug, Default, Clone, Serialize, PartialEq)]
pub struct Ach {
    pub key: String,
    pub name: String,
    pub desc: String,
    pub icon: String,
    pub pct: Option<f64>,
    pub hidden: bool,
    /// Unix seconds of when it was unlocked, 0 when the store gives no date.
    pub at: Option<u64>,
}

#[derive(Debug, Deserialize)]
pub struct Want {
    pub id: String,
    pub name: String,
    /// The store's own number of the game.
    #[serde(rename = "ref")]
    pub num: String,
    #[serde(default)]
    pub dir: String,
    #[serde(default)]
    pub launch: String,
}

#[derive(Debug, Default, Serialize)]
pub struct Got {
    pub lists: HashMap<String, Vec<Ach>>,
    /// Games the store says are owned and that were not asked about.
    pub games: Vec<Found>,
    /// Play time and the last day of the games that were asked about: minutes, and Unix seconds.
    pub times: HashMap<String, (u64, u64)>,
    /// Every game the account ever played, also the ones that are gone. Only Xbox tells.
    pub played: Vec<Title>,
    pub failed: usize,
    pub why: String,
}

// ---------- the store's window ----------

/// Runs a piece of script in the store's page and gives back its text. Another site's page answers nothing.
fn page(w: &WebviewWindow, origin: &str, body: &str) -> Option<String> {
    let (send, got) = mpsc::channel();
    let js = format!("(()=>{{try{{if(location.origin!=={})return '';{body}}}catch(e){{return ''}}}})()", json!(origin));
    w.eval_with_callback(js, move |answer| {
        let _ = send.send(answer);
    })
    .ok()?;
    serde_json::from_str::<String>(&got.recv_timeout(Duration::from_secs(12)).ok()?).ok().filter(|s| !s.is_empty())
}

fn open(app: &AppHandle, label: &str, title: &str, url: &str, visible: bool) -> Result<WebviewWindow, String> {
    if let Some(w) = app.get_webview_window(label) {
        let _ = w.destroy();
        std::thread::sleep(Duration::from_millis(300));
    }
    WebviewWindowBuilder::new(app, label, WebviewUrl::External(url.parse().map_err(|_| "bad address")?))
        .title(title)
        .inner_size(960.0, 780.0)
        .center()
        .visible(visible)
        .skip_taskbar(!visible)
        .focused(visible)
        .build()
        .map_err(|e| e.to_string())
}

/// The account's number in the ticket that Epic's store keeps, `eg1~header.payload.signature`.
fn epic_user(ticket: &str) -> Option<String> {
    let part = ticket.split('.').nth(1)?.replace('-', "+").replace('_', "/");
    let v: Value = serde_json::from_slice(&base64(part.as_bytes())).ok()?;
    let id = str_of(&v, "sub");
    (id.len() == 32 && id.bytes().all(|c| c.is_ascii_hexdigit())).then_some(id)
}

fn gog_session(t: &str) -> Option<Session> {
    let v: Value = serde_json::from_str(t).ok()?;
    let one = |a: &str, b: &str| Some(str_of(&v, a)).filter(|s| !s.is_empty()).unwrap_or_else(|| str_of(&v, b));
    let left = v["accessTokenExpires"].as_u64().or(v["access_token_expires"].as_u64()).unwrap_or(1800);
    // some answers give how long it lasts, others give the moment it ends
    let until = if left > 1_000_000_000 { left } else { now() + left };
    let s = Session { token: one("accessToken", "access_token"), user: one("userId", "galaxyUserId"), id: String::new(), until };
    (v["isLoggedIn"] != false && !s.token.is_empty() && !s.user.is_empty()).then_some(s)
}

fn ubi_session(t: &str) -> Option<Session> {
    let v: Value = serde_json::from_str(t).ok()?;
    let user = Some(str_of(&v, "userId")).filter(|u| !u.is_empty()).unwrap_or_else(|| str_of(&v, "profileId"));
    let s = Session { token: str_of(&v, "ticket"), user, id: str_of(&v, "sessionId"), until: unix(&str_of(&v, "expiration")) };
    (!s.token.is_empty() && !s.id.is_empty() && s.until > now() + 120).then_some(s)
}

fn ea_session(t: &str) -> Option<Session> {
    let v: Value = serde_json::from_str(t).ok()?;
    let token = str_of(&v, "access_token");
    let left = v["expires_in"].as_u64().or_else(|| v["expires_in"].as_str()?.parse().ok()).unwrap_or(3600);
    (!token.is_empty()).then(|| Session { token, until: now() + left, ..Default::default() })
}

/// Asks the open page who is signed in.
fn who(s: Store, w: &WebviewWindow) -> Option<Session> {
    const GET: &str = "const x=new XMLHttpRequest;x.open('GET',U,false);x.withCredentials=true;x.setRequestHeader('Accept','application/json');x.send();return x.responseText";
    match s {
        Gog => gog_session(&page(w, s.origin(), &GET.replace("U,", "'https://menu.gog.com/v1/account/basic',"))?),
        Ea => ea_session(&page(w, s.origin(), &GET.replace("U,", &format!("'{EA_TOKEN}',")))?),
        Ubisoft => ubi_session(&page(w, s.origin(), "return localStorage.getItem('PRODloginData')||''")?),
        Xbox => {
            // the site keeps its ticket in a cookie, and newer pages keep it in their own storage
            let mut all: Vec<Session> = w.cookies_for_url("https://www.xbox.com/".parse().ok()?).ok()?.iter().filter(|c| xbox_cookie(c.name())).filter_map(|c| xbox_ticket(&serde_json::from_str(&unescape(c.value())).ok()?)).collect();
            all.extend(page(w, s.origin(), XBOX_KEPT).and_then(|t| serde_json::from_str::<Vec<Value>>(&t).ok()).into_iter().flatten().filter_map(|v| xbox_ticket(&v)));
            all.into_iter().find_map(xbox_known)
        }
        Epic => {
            page(w, s.origin(), "return document.readyState=='loading'?'':'yes'")?;
            let c = w.cookies_for_url(s.quiet().parse().ok()?).ok()?;
            let user = c.iter().filter(|c| c.name() == "EPIC_EG1").find_map(|c| epic_user(c.value()))?;
            Some(Session { user, until: now() + 3600, ..Default::default() })
        }
    }
}

/// Ubisoft keeps the owner signed in behind one "continue" button. It is pressed only when it is the page's one button and no password is asked.
const RESUME: &str = "if(!localStorage.getItem('PRODrememberMe'))return 'no';if([...document.querySelectorAll('input[type=password]')].some(e=>e.offsetParent))return 'no';\
    const b=[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&!e.disabled);if(b.length!=1)return '';b[0].click();return 'yes'";

/// Tells the interface how a sign-in or a reading goes: `wait` for the owner, `in` once the store let them in, `read` with how many games are done.
fn say(app: &AppHandle, s: Store, step: &str, done: usize) {
    let id = s.window().trim_start_matches("store-");
    let _ = app.emit_to("main", "store", (id, step, done));
}

/// The owner is past Epic's sign-in page and on the store itself.
fn past_login(s: Store, w: &WebviewWindow) -> bool {
    s == Epic && w.url().is_ok_and(|u| u.host_str() == Some("store.epicgames.com"))
}

/// Epic keeps the owner signed in between visits, so its ticket may be here before any page opens.
fn epic_knows(app: &AppHandle) -> bool {
    let Some(main) = app.get_webview_window("main") else { return false };
    let Ok(site) = Epic.quiet().parse() else { return false };
    main.cookies_for_url(site).is_ok_and(|c| c.iter().any(|c| c.name() == "EPIC_EG1" && epic_user(c.value()).is_some()))
}

/// Opens the store and waits until it knows the owner. Visible, the owner has ten minutes and can close the window.
fn enter(app: &AppHandle, s: Store, visible: bool) -> Result<Option<(WebviewWindow, Session)>, String> {
    let label = s.window();
    let w = open(app, label, &format!("Sign in to {}", s.name()), &if visible { s.login() } else { s.quiet().into() }, visible)?;
    // EA hands out what is needed on a bare page, so a second window asks for it while the owner signs in on the first
    let asks = if s == Ea && visible { open(app, "store-ea-ask", "EA", s.quiet(), false)? } else { w.clone() };
    if visible {
        say(app, s, "wait", 0);
    }
    let end = Instant::now() + Duration::from_secs(if visible { 600 } else { 25 });
    let (mut found, mut resumed, mut turn) = (None, false, 0);
    // when the store let the owner in, and its page still has to load
    let mut let_in: Option<Instant> = None;
    let step = Duration::from_millis(if s == Epic { 400 } else { 1500 });
    while Instant::now() < end && app.get_webview_window(label).is_some() {
        std::thread::sleep(step);
        turn += 1;
        if s == Ea && visible && turn % 2 == 1 {
            continue;
        }
        if visible && past_login(s, &w) {
            let at = *let_in.get_or_insert_with(|| {
                // nothing is left for the owner to do here, and the shop's front page only looks like something went wrong
                let _ = w.hide();
                say(app, s, "in", 0);
                Instant::now()
            });
            if at.elapsed() > Duration::from_secs(45) && !w.is_visible().unwrap_or(true) {
                let _ = w.show();
            }
        }
        found = who(s, &asks);
        if found.is_some() {
            break;
        }
        if s == Ubisoft && !visible && turn >= 2 {
            if !resumed {
                if page(&w, s.origin(), "return localStorage.getItem('PRODrememberMe')?'yes':''").is_none() {
                    break;
                }
                resumed = true;
                let _ = w.navigate(s.login().parse().map_err(|_| "bad address")?);
            } else if page(&w, s.origin(), RESUME).as_deref() == Some("no") {
                break;
            }
        }
        // the page is there and nobody is signed in
        if !visible && s != Ubisoft && turn >= match s { Epic => 30, Xbox => 14, _ => 6 } {
            break;
        }
    }
    if s == Ea && visible {
        let _ = asks.destroy();
    }
    match found {
        Some(f) => {
            let _ = w.hide();
            if visible && let_in.is_none() {
                say(app, s, "in", 0);
            }
            Ok(Some((w, f)))
        }
        None => {
            let _ = w.destroy();
            Ok(None)
        }
    }
}

// ---------- what each store is asked ----------

fn ask(r: ureq::Request, body: Option<Value>) -> Result<Value, Bad> {
    let r = r.set("Accept", "application/json");
    match body.map_or_else(|| r.clone().call(), |b| r.clone().send_json(b)) {
        Ok(a) => {
            let t = a.into_string().map_err(|e| Bad::Other(e.to_string()))?;
            serde_json::from_str(&t).map_err(|_| Bad::Other("the answer could not be read".into()))
        }
        Err(ureq::Error::Status(401 | 403, _)) => Err(Bad::Out),
        Err(ureq::Error::Status(404, _)) => Err(Bad::None),
        Err(ureq::Error::Status(n, _)) => Err(Bad::Other(format!("the store answered with error {n}"))),
        // the address is left out: it can carry the account's number
        Err(ureq::Error::Transport(t)) => Err(Bad::Other(format!("the store could not be reached ({})", t.kind()))),
    }
}

fn num(v: &Value) -> String {
    v.as_str().map(String::from).or_else(|| v.as_u64().map(|n| n.to_string())).unwrap_or_default()
}

fn https(v: &Value) -> String {
    let u = v.as_str().unwrap_or_default();
    if u.starts_with("https://") { u.into() } else if u.starts_with("//") { format!("https:{u}") } else { String::new() }
}

fn digits(t: &str) -> bool {
    !t.is_empty() && t.len() < 24 && t.bytes().all(|c| c.is_ascii_digit())
}

fn gog_list(v: &Value) -> Vec<Ach> {
    let one = |i: &Value, keys: &[&str]| keys.iter().map(|k| num(&i[*k])).find(|s| !s.is_empty()).unwrap_or_default();
    v["items"].as_array().into_iter().flatten().map(|i| {
        let key = one(i, &["achievement_key", "achievement_id", "id"]);
        let icon = [&i["image_url_unlocked"], &i["imageUrlUnlocked"]].iter().map(|u| https(u)).find(|u| !u.is_empty()).unwrap_or_default();
        Ach { name: one(i, &["name", "achievement_key"]), desc: num(&i["description"]), icon, pct: i["rarity"].as_f64().map(|r| r.clamp(0.0, 100.0)), hidden: i["visible"] == false, at: i["date_unlocked"].as_str().filter(|d| !d.is_empty()).map(unix), key }
    }).filter(|a| !a.key.is_empty()).collect()
}

/// GOG files a game's achievements under another number. An installed game carries it, and GOG Database knows the rest.
fn gog_client(g: &Want, data: &Path) -> Result<String, Bad> {
    if !digits(&g.num) {
        return Err(Bad::None);
    }
    let of = |v: &Value| [str_of(v, "clientId"), str_of(v, "client_id")].into_iter().find(|c| digits(c));
    if let Some(c) = crate::found::json(&Path::new(&g.dir).join(format!("goggame-{}.info", g.num))).filter(|_| !g.dir.is_empty()).as_ref().and_then(of) {
        return Ok(c);
    }
    let file = data.join("gog-clients.json");
    static BOOK: Mutex<()> = Mutex::new(());
    let read = || -> HashMap<String, String> { std::fs::read_to_string(&file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default() };
    let had = { let _b = hold(&BOOK); read() };
    if let Some(c) = had.get(&g.num) {
        return if c.is_empty() { Err(Bad::None) } else { Ok(c.clone()) };
    }
    let web = crate::net::direct();
    let found = match ask(web.get(&format!("https://www.gogdb.org/data/products/{}/product.json", g.num)), None) {
        Ok(v) => of(&v).or_else(|| {
            let mut b: Vec<&Value> = v["builds"].as_array().into_iter().flatten().collect();
            b.sort_by_key(|b| (b["listed"] != true, std::cmp::Reverse(str_of(b, "date_published"))));
            b.iter().map(|b| str_of(b, "link")).filter(|l| l.starts_with("https://cdn.gog.com/") || l.starts_with("https://gog-cdn-fastly.gog.com/")).take(3).find_map(|l| of(&packed(&web, &l)?))
        }).unwrap_or_default(),
        Err(Bad::None) => String::new(),
        Err(Bad::Out) => return Err(Bad::Other("GOG Database did not answer".into())),
        Err(e) => return Err(e),
    };
    let _b = hold(&BOOK);
    let mut had = read();
    had.insert(g.num.clone(), found.clone());
    let _ = std::fs::write(&file, serde_json::to_string(&had).unwrap_or_default());
    if found.is_empty() { Err(Bad::None) } else { Ok(found) }
}

/// A build's sheet, which GOG keeps compressed.
fn packed(web: &ureq::Agent, url: &str) -> Option<Value> {
    use std::io::Read;
    const MOST: u64 = 8 << 20;
    let mut b = Vec::new();
    web.get(url).call().ok()?.into_reader().take(MOST).read_to_end(&mut b).ok()?;
    serde_json::from_slice(&b).ok().or_else(|| {
        let mut t = Vec::new();
        flate2::read::ZlibDecoder::new(&b[..]).take(MOST).read_to_end(&mut t).ok()?;
        serde_json::from_slice(&t).ok()
    })
}

fn gog(g: &Want, s: &Session, data: &Path) -> Result<Vec<Ach>, Bad> {
    if !digits(&s.user) {
        return Err(Bad::Out);
    }
    let c = gog_client(g, data)?;
    let v = ask(crate::net::direct().get(&format!("https://gameplay.gog.com/clients/{c}/users/{}/achievements?locale=en-US", s.user)).set("Authorization", &format!("Bearer {}", s.token)), None)?;
    Ok(gog_list(&v))
}

const EPIC_LIST: &str = "query Achievement($SandboxId: String!, $Locale: String!) { Achievement { productAchievementsRecordBySandbox(sandboxId: $SandboxId, locale: $Locale) { productId achievements { achievement { name hidden unlockedDisplayName unlockedDescription unlockedIconLink rarity { percent } } } } } }";
const EPIC_MINE: &str = "query playerProfileAchievementsByProductId($EpicAccountId: String!, $ProductId: String!) { PlayerProfile { playerProfile(epicAccountId: $EpicAccountId) { productAchievements(productId: $ProductId) { ... on PlayerProductAchievementsResponseSuccess { data { playerAchievements { playerAchievement { achievementName unlocked unlockDate } } } } } } } }";

fn epic_list(all: &Value, mine: &Value) -> Vec<Ach> {
    let at: HashMap<String, u64> = mine["data"]["PlayerProfile"]["playerProfile"]["productAchievements"]["data"]["playerAchievements"].as_array().into_iter().flatten().map(|a| &a["playerAchievement"]).filter(|a| a["unlocked"] == true).map(|a| (str_of(a, "achievementName"), unix(&str_of(a, "unlockDate")))).collect();
    all["data"]["Achievement"]["productAchievementsRecordBySandbox"]["achievements"].as_array().into_iter().flatten().map(|a| &a["achievement"]).map(|a| {
        let key = str_of(a, "name");
        Ach { name: str_of(a, "unlockedDisplayName"), desc: str_of(a, "unlockedDescription"), icon: https(&a["unlockedIconLink"]), pct: a["rarity"]["percent"].as_f64(), hidden: a["hidden"] == true, at: at.get(&key).copied(), key }
    }).filter(|a| !a.key.is_empty()).collect()
}

/// The namespace in `com.epicgames.launcher://apps/<namespace>%3A<item>%3A<app>?…`.
fn sandbox(launch: &str) -> Option<&str> {
    let id = launch.strip_prefix("com.epicgames.launcher://apps/")?.split('?').next()?;
    let (space, rest) = id.split_once("%3A")?;
    (rest.contains("%3A") && !space.is_empty() && space.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')).then_some(space)
}

/// Several questions at once, asked by the store's own page as it does for its achievements page.
/// The page works through them by itself, and what is ready is picked up from it again and again.
fn epic_ask(w: &WebviewWindow, all: &[(usize, &str, Value)], mut each: impl FnMut(usize)) -> Result<HashMap<usize, Result<Value, String>>, Bad> {
    let mut out = HashMap::new();
    if all.is_empty() {
        return Ok(out);
    }
    let q: Vec<Value> = all.iter().map(|(i, q, v)| json!([i, json!({ "query": q, "variables": v }).to_string()])).collect();
    let start = format!(
        "const q={},o=window.__loadout={{r:{{}}}},one=async j=>{{const x=await fetch('/graphql',{{method:'POST',credentials:'include',headers:{{'Content-Type':'application/json'}},body:j[1]}});return[x.status,await x.text()]}},\
         run=async()=>{{for(let j;j=q.shift();){{let a;try{{a=await one(j);if(a[0]==429){{await new Promise(k=>setTimeout(k,5000));a=await one(j)}}}}catch(e){{a=[0,'']}}o.r[j[0]]=a}}}};for(let i=0;i<{AT_ONCE};i++)run();return 'yes'",
        json!(q)
    );
    let quiet = || Bad::Other("the store's page did not answer".into());
    page(w, Epic.origin(), &start).ok_or_else(quiet)?;
    let mut last = Instant::now();
    while out.len() < all.len() {
        std::thread::sleep(Duration::from_millis(250));
        let got: HashMap<usize, (u16, String)> = page(w, Epic.origin(), "const o=window.__loadout,a=o.r;o.r={};return JSON.stringify(a)").and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default();
        if got.is_empty() {
            if last.elapsed() > Duration::from_secs(25) {
                return Err(quiet());
            }
            continue;
        }
        last = Instant::now();
        for (i, (status, text)) in got {
            each(i);
            out.insert(i, match status {
                200 => serde_json::from_str(&text).map_err(|_| "the answer could not be read".into()),
                401 => return Err(Bad::Out),
                0 => Err("the store could not be reached".into()),
                n => Err(format!("the store answered with error {n}")),
            });
        }
    }
    Ok(out)
}

/// How many games a store is asked about at the same time.
const AT_ONCE: usize = 4;

fn epic(games: &[Want], s: &Session, w: &WebviewWindow, got: &mut Got, tell: impl Fn(usize)) -> Result<(), Bad> {
    let lists: Vec<_> = games.iter().enumerate().filter_map(|(i, g)| Some((i, EPIC_LIST, json!({ "SandboxId": sandbox(&g.launch)?, "Locale": "en" })))).collect();
    let bad = |got: &mut Got, e: String| {
        note(Epic, &e);
        got.failed += 1;
        got.why = e;
    };
    let mut done = games.len() - lists.len();
    let mut all = HashMap::new();
    let mut mine = Vec::new();
    for (i, a) in epic_ask(w, &lists, |_| {})? {
        let v = match a {
            Ok(v) => v,
            Err(e) => {
                bad(got, e);
                done += 1;
                continue;
            }
        };
        let product = str_of(&v["data"]["Achievement"]["productAchievementsRecordBySandbox"], "productId");
        if product.is_empty() {
            if v["errors"].is_array() && v["data"].is_null() {
                bad(got, "the store did not understand the question".into());
            }
            done += 1;
            continue;
        }
        mine.push((i, EPIC_MINE, json!({ "EpicAccountId": s.user, "ProductId": product })));
        all.insert(i, v);
    }
    tell(done);
    let part = epic_ask(w, &mine, |_| {
        done += 1;
        tell(done);
    })?;
    for (i, a) in part {
        match a {
            // without the owner's part every game would look untouched
            Ok(m) if m["data"]["PlayerProfile"]["playerProfile"]["productAchievements"].is_object() => {
                let l = epic_list(&all[&i], &m);
                if !l.is_empty() {
                    got.lists.insert(games[i].id.clone(), l);
                }
            }
            Ok(_) => bad(got, "Epic did not share your achievements. Check that your Epic profile shows them".into()),
            Err(e) => bad(got, e),
        }
    }
    if got.lists.is_empty() && got.failed >= 3 {
        return Err(Bad::Other(got.why.clone()));
    }
    Ok(())
}

const EA_OWNED: &str = "query GetOwnedGameProducts($locale: Locale!, $entitlementEnabled: Boolean!, $storefronts: [UserGameProductStorefront!]!, $type: [GameProductType!]!, $platforms: [GamePlatform!]!, $limit: Int!) { me { player { psd } ownedGameProducts(locale: $locale entitlementEnabled: $entitlementEnabled storefronts: $storefronts type: $type platforms: $platforms paging: { limit: $limit }) { items { originOfferId product { id name gameSlug baseItem { gameType } } } } } }";
const EA_LIST: &str = "query GetAchievements($offerId: String!, $playerPsd: String!, $locale: Locale!) { achievements(offerId: $offerId playerPsd: $playerPsd showHidden: true locale: $locale) { id achievements { id name description awardCount date } } }";

fn ea_ask(q: &str, v: Value, s: &Session) -> Result<Value, Bad> {
    let r = ask(crate::net::direct().post("https://service-aggregation-layer.juno.ea.com/graphql").set("Authorization", &format!("Bearer {}", s.token)), Some(json!({ "query": q, "variables": v })))?;
    if r["data"].is_null() {
        return Err(Bad::Other("the store did not understand the question".into()));
    }
    Ok(r)
}

fn ea_list(v: &Value) -> Vec<Ach> {
    v["data"]["achievements"].as_array().into_iter().flatten().flat_map(|s| s["achievements"].as_array().into_iter().flatten()).map(|a| Ach { key: num(&a["id"]), name: str_of(a, "name"), desc: str_of(a, "description"), at: (a["awardCount"].as_f64().unwrap_or(0.0) > 0.0).then(|| unix(&str_of(a, "date"))), ..Default::default() }).filter(|a| !a.key.is_empty()).collect()
}

fn plain(n: &str) -> String {
    n.replace(['™', '®', '©'], "").chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect()
}

/// The base games the account owns: offer and name.
fn ea_owned(v: &Value) -> Vec<(String, String)> {
    let mut seen = HashSet::new();
    v["data"]["me"]["ownedGameProducts"]["items"].as_array().into_iter().flatten().filter(|i| i["product"]["baseItem"]["gameType"] == "BASE_GAME").map(|i| (str_of(i, "originOfferId"), str_of(&i["product"], "name").replace(['™', '®', '©'], "").trim().to_string())).filter(|(o, n)| !o.is_empty() && !n.is_empty() && seen.insert(plain(n))).collect()
}

const UBI: &str = "https://public-ubiservices.ubi.com/";
const UBI_LIST: &str = "query GetAchievements($spaceId: String!, $productId: Int) { game(spaceId: $spaceId) { id name viewer { meta { id achievements(productId: $productId) { totalCount completedCount nodes { id achievementId title description icon viewer { meta { id completionDate isCompleted } } } } } } } }";

fn ubi(r: ureq::Request, s: &Session) -> ureq::Request {
    r.set("Ubi-AppId", UBI_APP).set("Authorization", &format!("ubi_v1 t={}", s.token)).set("Ubi-SessionId", &s.id).set("Ubi-LocaleCode", "en-US")
}

/// Which place of Ubisoft's services keeps each game.
fn ubi_spaces(v: &Value) -> HashMap<String, String> {
    v["entitlements"].as_array().into_iter().flatten().filter(|e| str_of(e, "type").eq_ignore_ascii_case("game") && !str_of(e, "spaceId").is_empty()).map(|e| (num(&e["productId"]), str_of(e, "spaceId"))).collect()
}

fn ubi_list(v: &Value) -> Vec<Ach> {
    v["data"]["game"]["viewer"]["meta"]["achievements"]["nodes"].as_array().into_iter().flatten().map(|n| {
        let m = &n["viewer"]["meta"];
        Ach { key: num(&n["achievementId"]), name: str_of(n, "title"), desc: str_of(n, "description"), icon: https(&n["icon"]), at: (m["isCompleted"] == true).then(|| unix(&str_of(m, "completionDate"))), ..Default::default() }
    }).filter(|a| !a.key.is_empty()).collect()
}

// ---------- Xbox ----------

/// Finds the tickets in what Xbox's page keeps: an object with a token and the owner's hash.
const XBOX_KEPT: &str = "const o=[],f=(v,d)=>{if(!v||typeof v!='object'||d>5||o.length>9)return;if(v.Token&&(v.UserClaims||v.DisplayClaims))o.push({Token:v.Token,UserClaims:v.UserClaims,DisplayClaims:v.DisplayClaims});else Object.values(v).forEach(x=>f(x,d+1))};\
    for(const s of [localStorage,sessionStorage])for(let i=0;i<s.length;i++){try{f(JSON.parse(s.getItem(s.key(i))),0)}catch(e){}}return o.length?JSON.stringify(o):''";

/// The ticket for Xbox's own services. The site keeps others beside it, for its shop and its streaming.
fn xbox_cookie(name: &str) -> bool {
    unescape(name).trim_end_matches('/') == "XBXXtkhttp://xboxlive.com"
}

/// Text from an address or a cookie, where a character can be written as `%2F`.
fn unescape(t: &str) -> String {
    let b = t.as_bytes();
    let (mut out, mut i) = (Vec::with_capacity(b.len()), 0);
    while i < b.len() {
        let hex = (b[i] == b'%').then(|| b.get(i + 1..i + 3)).flatten().and_then(|h| u8::from_str_radix(std::str::from_utf8(h).ok()?, 16).ok());
        out.push(hex.unwrap_or(b[i]));
        i += if hex.is_some() { 3 } else { 1 };
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn xbox_ticket(v: &Value) -> Option<Session> {
    let token = str_of(v, "Token");
    let id = [&v["UserClaims"]["uhs"], &v["DisplayClaims"]["xui"][0]["uhs"]].iter().map(|x| num(x)).find(|x| digits(x))?;
    (!token.is_empty() && token.bytes().all(|c| c.is_ascii_graphic())).then(|| Session { token, id, until: now() + 3000, ..Default::default() })
}

/// Tickets that Xbox refused, so an old one is asked about once.
static REFUSED: Mutex<Vec<String>> = Mutex::new(Vec::new());

/// Whose ticket it is. An old one that is still lying there is nobody's.
fn xbox_known(mut s: Session) -> Option<Session> {
    if hold(&REFUSED).contains(&s.token) {
        return None;
    }
    match xbox_ask(crate::net::direct().get("https://profile.xboxlive.com/users/me/profile/settings?settings=Gamertag"), &s, 2, None) {
        Ok(v) => {
            s.user = num(&v["profileUsers"][0]["id"]);
            digits(&s.user).then_some(s)
        }
        Err(Bad::Out) => {
            hold(&REFUSED).push(s.token);
            None
        }
        Err(_) => None,
    }
}

fn xbox_ask(r: ureq::Request, s: &Session, version: u8, body: Option<Value>) -> Result<Value, Bad> {
    ask(r.set("Authorization", &format!("XBL3.0 x={};{}", s.id, s.token)).set("x-xbl-contract-version", &version.to_string()).set("Accept-Language", "en-US"), body)
}

/// A game in the account's history.
#[derive(Debug, Default, Clone, Serialize, PartialEq)]
pub struct Title {
    pub id: String,
    pub name: String,
    /// The package family of the PC version, empty for a console game.
    pub family: String,
    pub img: String,
    pub pc: bool,
    /// Unix seconds.
    pub last: u64,
    pub minutes: u64,
    /// Unlocked achievements.
    pub got: u64,
}

fn xbox_titles(v: &Value) -> Vec<Title> {
    v["titles"].as_array().into_iter().flatten().filter(|t| t["type"].as_str().is_none_or(|k| k.eq_ignore_ascii_case("game"))).map(|t| Title {
        id: num(&t["titleId"]),
        name: str_of(t, "name"),
        family: str_of(t, "pfn"),
        img: https(&json!(str_of(t, "displayImage").replacen("http://", "https://", 1))),
        pc: t["devices"].as_array().is_some_and(|d| d.iter().any(|d| d == "PC" || d == "Win32")),
        last: unix(&str_of(&t["titleHistory"], "lastTimePlayed")),
        minutes: 0,
        got: t["achievement"]["currentAchievements"].as_u64().unwrap_or(0),
    }).filter(|t| digits(&t.id) && !t.name.is_empty()).collect()
}

/// Minutes by title.
fn xbox_minutes(v: &Value) -> HashMap<String, u64> {
    v["statlistscollection"].as_array().into_iter().flatten().flat_map(|l| l["stats"].as_array().into_iter().flatten()).filter(|s| s["name"] == "MinutesPlayed").filter_map(|s| Some((num(&s["titleid"]), num(&s["value"]).parse().ok()?))).collect()
}

/// The history is the same for every group of games, so it is kept for a few minutes.
static HISTORY: Mutex<Option<(Instant, String, Vec<Title>)>> = Mutex::new(None);

fn xbox_history(s: &Session) -> Result<Vec<Title>, Bad> {
    if let Some((at, who, l)) = hold(&HISTORY).as_ref() {
        if *who == s.user && at.elapsed() < Duration::from_secs(300) {
            return Ok(l.clone());
        }
    }
    let web = crate::net::direct();
    let mut l = xbox_titles(&xbox_ask(web.get(&format!("https://titlehub.xboxlive.com/users/xuid({})/titles/titlehistory/decoration/achievement,image,detail", s.user)), s, 2, None)?);
    let ids: Vec<String> = l.iter().map(|t| t.id.clone()).collect();
    for part in ids.chunks(100) {
        let q = json!({ "arrangebyfield": "xuid", "xuids": [s.user], "stats": part.iter().map(|t| json!({ "name": "MinutesPlayed", "titleId": t })).collect::<Vec<_>>() });
        match xbox_ask(web.post("https://userstats.xboxlive.com/batch"), s, 2, Some(q)) {
            Ok(v) => {
                let m = xbox_minutes(&v);
                l.iter_mut().for_each(|t| t.minutes = m.get(&t.id).copied().unwrap_or(t.minutes));
            }
            Err(Bad::Out) => return Err(Bad::Out),
            // the games and their achievements are worth having without the hours
            Err(Bad::None) => break,
            Err(Bad::Other(e)) => {
                note(Xbox, &format!("play time: {e}"));
                break;
            }
        }
    }
    *hold(&HISTORY) = Some((Instant::now(), s.user.clone(), l.clone()));
    Ok(l)
}

fn xbox_list(v: &Value) -> Vec<Ach> {
    v["achievements"].as_array().into_iter().flatten().map(|a| {
        let done = a["progressState"] == "Achieved" || a["unlocked"] == true;
        let desc = [str_of(a, "description"), str_of(a, "lockedDescription")];
        let icon = a["mediaAssets"].as_array().into_iter().flatten().find(|m| m["type"] == "Icon").map(|m| https(&m["url"])).unwrap_or_default();
        let when = [str_of(&a["progression"], "timeUnlocked"), str_of(a, "timeUnlocked")].into_iter().find(|t| !t.is_empty()).unwrap_or_default();
        Ach { key: num(&a["id"]), name: str_of(a, "name"), desc: desc.into_iter().find(|d| !d.is_empty()).unwrap_or_default(), icon, pct: a["rarity"]["currentPercentage"].as_f64().filter(|p| *p > 0.0), hidden: a["isSecret"] == true, at: done.then(|| unix(&when)) }
    }).filter(|a| !a.key.is_empty() && !a.name.is_empty()).collect()
}

/// The list of one game. Only the newer form of the answer has how rare each one is.
fn xbox(id: &str, s: &Session) -> Result<Vec<Ach>, Bad> {
    let at = |version: u8| {
        let (mut out, mut next) = (Vec::new(), String::new());
        for _ in 0..5 {
            let mut r = crate::net::direct().get(&format!("https://achievements.xboxlive.com/users/xuid({})/achievements", s.user)).query("titleId", id).query("maxItems", "1000");
            if !next.is_empty() {
                r = r.query("continuationToken", &next);
            }
            let v = xbox_ask(r, s, version, None)?;
            out.extend(xbox_list(&v));
            next = num(&v["pagingInfo"]["continuationToken"]);
            if next.is_empty() {
                break;
            }
        }
        Ok(out)
    };
    match at(4) {
        Ok(l) if !l.is_empty() => Ok(l),
        Err(Bad::Out) => Err(Bad::Out),
        _ => at(2),
    }
}

/// The game in the history that is this one: by its package first, then by its name.
fn xbox_title<'a>(g: &Want, all: &'a [Title]) -> Option<&'a Title> {
    let family = g.launch.split_once("AppsFolder\\").and_then(|(_, r)| r.split_once('!')).map(|(f, _)| f).unwrap_or_default();
    all.iter().find(|t| !family.is_empty() && t.family.eq_ignore_ascii_case(family)).or_else(|| all.iter().filter(|t| plain(&t.name) == plain(&g.name)).max_by_key(|t| (t.pc, t.got)))
}

/// Asks about the games, a few at the same time. A game the store has nothing about is left out, and three failures with nothing read end it.
fn each(s: Store, games: &[Want], got: &mut Got, tell: impl Fn(usize) + Sync, one: impl Fn(&Want) -> Result<Vec<Ach>, Bad> + Sync) -> Result<(), Bad> {
    let (next, done, stop) = (AtomicUsize::new(0), AtomicUsize::new(0), Mutex::new(None));
    let all = Mutex::new(std::mem::take(got));
    std::thread::scope(|t| {
        for _ in 0..AT_ONCE.min(games.len()) {
            t.spawn(|| {
                while hold(&stop).is_none() {
                    let Some(g) = games.get(next.fetch_add(1, Relaxed)) else { break };
                    let answer = one(g);
                    let mut a = hold(&all);
                    match answer {
                        Ok(l) if !l.is_empty() => {
                            a.lists.insert(g.id.clone(), l);
                        }
                        Ok(_) | Err(Bad::None) => {}
                        Err(Bad::Out) => *hold(&stop) = Some(Bad::Out),
                        Err(Bad::Other(e)) => {
                            note(s, &e);
                            a.failed += 1;
                            a.why = e;
                            if a.failed >= 3 && a.lists.is_empty() {
                                *hold(&stop) = Some(Bad::Other(a.why.clone()));
                            }
                        }
                    }
                    drop(a);
                    tell(done.fetch_add(1, Relaxed) + 1);
                    std::thread::sleep(Duration::from_millis(250));
                }
            });
        }
    });
    *got = all.into_inner().unwrap_or_else(|e| e.into_inner());
    stop.into_inner().unwrap_or_else(|e| e.into_inner()).map_or(Ok(()), Err)
}

/// Epic answers only to its own page, so its hidden window stays for a while between two groups of games.
static EPIC_AT: Mutex<Option<Instant>> = Mutex::new(None);
fn epic_later(app: &AppHandle) {
    *hold(&EPIC_AT) = Some(Instant::now());
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(40));
        let _one = hold(&ONE);
        let idle = hold(&EPIC_AT).is_some_and(|t| t.elapsed() >= Duration::from_secs(39));
        if let Some(w) = app.get_webview_window(Epic.window()).filter(|_| idle) {
            let _ = w.destroy();
        }
    });
}

/// The achievements of these games as the store has them. `None` when the owner is not signed in, or closed the window.
pub fn read(app: &AppHandle, data: &Path, store: &str, games: &[Want], sign_in: bool) -> Result<Option<Got>, String> {
    let s = Store::of(store)?;
    let _one = hold(&ONE);
    let had = hold(&KNOWN).as_ref().and_then(|k| k.get(&s).cloned()).filter(|k| k.until > now() + 60);
    let kept = app.get_webview_window(s.window()).filter(|_| s == Epic && !sign_in);
    let quiet = sign_in && s == Epic && epic_knows(app);
    let (w, mut ses) = match (had, kept) {
        (Some(h), Some(w)) => (Some(w), h),
        (Some(h), None) if s != Epic => (None, h),
        _ => match (if quiet { enter(app, s, false)? } else { None }).map_or_else(|| enter(app, s, sign_in), |x| Ok(Some(x)))? {
            Some((w, n)) => (Some(w), n),
            None => return Ok(None),
        },
    };
    if s != Epic {
        if let Some(w) = &w {
            let _ = w.destroy();
        }
    }
    if sign_in {
        say(app, s, "in", 0);
    }
    let mut got = Got::default();
    let tell = |n: usize| say(app, s, "read", n);
    let end = (|| match s {
        Gog => each(s, games, &mut got, tell, |g| gog(g, &ses, data)),
        Epic => epic(games, &ses, w.as_ref().ok_or(Bad::Out)?, &mut got, tell),
        Ea => {
            let v = ea_ask(EA_OWNED, json!({ "locale": "DEFAULT", "entitlementEnabled": false, "storefronts": ["EA"], "type": ["DIGITAL_FULL_GAME", "PACKAGED_FULL_GAME"], "platforms": ["PC"], "limit": 9999 }), &ses)?;
            let (psd, own) = (num(&v["data"]["me"]["player"]["psd"]), ea_owned(&v));
            if psd.is_empty() {
                return Err(Bad::Out);
            }
            let known: HashSet<String> = games.iter().flat_map(|g| [plain(&g.name), g.num.clone()]).collect();
            got.games = own.iter().filter(|(o, n)| !known.contains(o) && !known.contains(&plain(n))).map(|(o, n)| Found { src: "ea", id: o.clone(), name: n.clone(), launch: format!("origin2://game/launch?offerIds={o}"), ..Default::default() }).collect();
            each(s, games, &mut got, tell, |g| {
                let offer = own.iter().find(|(o, n)| *o == g.num || plain(n) == plain(&g.name)).map(|o| o.0.clone()).ok_or(Bad::None)?;
                Ok(ea_list(&ea_ask(EA_LIST, json!({ "offerId": offer, "playerPsd": psd, "locale": "US" }), &ses)?))
            })
        }
        Xbox => {
            let all = xbox_history(&ses)?;
            got.times = games.iter().filter_map(|g| xbox_title(g, &all).map(|t| (g.id.clone(), (t.minutes, t.last)))).collect();
            let end = each(s, games, &mut got, tell, |g| xbox(&xbox_title(g, &all).ok_or(Bad::None)?.id, &ses));
            got.played = all;
            end
        }
        Ubisoft => {
            let web = crate::net::direct();
            // the page's ticket is for the page: Ubisoft gives another one for its games
            let r = ask(ubi(web.put(&format!("{UBI}v3/profiles/sessions")), &ses).set("Ubi-RequestedPlatformType", "uplay"), Some(json!({ "rememberMe": false })))?;
            let new = ubi_session(&r.to_string()).ok_or(Bad::Out)?;
            let at = ubi_spaces(&ask(ubi(web.get("https://api-ubiservices.ubi.com/v1/profiles/me/global/ubiconnect/entitlement/api/entitlements"), &new), None)?);
            each(s, games, &mut got, tell, |g| {
                let space = at.get(&g.num).ok_or(Bad::None)?;
                let v = json!({ "operationName": "GetAchievements", "query": UBI_LIST, "variables": { "spaceId": space, "productId": g.num.parse::<u64>().unwrap_or(0) } });
                Ok(ubi_list(&ask(ubi(web.post(&format!("{UBI}v1/profiles/me/uplay/graphql")), &new), Some(v))?))
            })
        }
    })();
    if let Some(w) = w {
        if s == Epic && end.is_ok() { epic_later(app) } else { let _ = w.destroy(); }
    }
    match end {
        Ok(()) => {
            hold(&KNOWN).get_or_insert_default().insert(s, std::mem::take(&mut ses));
            Ok(Some(got))
        }
        Err(Bad::Out) => {
            note(s, "signed out");
            if let Some(k) = hold(&KNOWN).as_mut() {
                k.remove(&s);
            }
            Ok(None)
        }
        Err(Bad::None) => Ok(Some(got)),
        Err(Bad::Other(e)) => {
            note(s, &e);
            Err(e)
        }
    }
}

/// Forgets the sign-in: the store's cookies, and what its page kept.
pub fn forget(app: &AppHandle, store: &str) -> Result<(), String> {
    let s = Store::of(store)?;
    let _one = hold(&ONE);
    if let Some(k) = hold(&KNOWN).as_mut() {
        k.remove(&s);
    }
    if let Some(w) = app.get_webview_window(s.window()) {
        let _ = w.destroy();
    }
    if s == Ubisoft {
        let w = open(app, s.window(), "Ubisoft", s.quiet(), false)?;
        for _ in 0..8 {
            std::thread::sleep(Duration::from_millis(700));
            if page(&w, s.origin(), "localStorage.clear();return 'yes'").is_some() {
                break;
            }
        }
        let _ = w.destroy();
    }
    let Some(main) = app.get_webview_window("main") else { return Ok(()) };
    for site in s.sites() {
        for c in main.cookies_for_url(site.parse().map_err(|_| "bad address")?).map_err(|e| e.to_string())? {
            let _ = main.delete_cookie(c);
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    fn v(t: &str) -> Value {
        serde_json::from_str(t).unwrap()
    }

    #[test]
    fn who_is_signed_in() {
        // {"sub":"0123456789abcdef0123456789abcdef"}
        assert_eq!(epic_user("eg1~aa.eyJzdWIiOiIwMTIzNDU2Nzg5YWJjZGVmMDEyMzQ1Njc4OWFiY2RlZiJ9.zz").as_deref(), Some("0123456789abcdef0123456789abcdef"));
        assert!(epic_user("eg1~aa.e30.zz").is_none() && epic_user("").is_none());
        let g = gog_session(r#"{"isLoggedIn":true,"userId":"48","accessToken":"t","accessTokenExpires":3600}"#).unwrap();
        assert!(g.user == "48" && g.until > now() + 3000 && g.until < now() + 4000);
        assert!(gog_session(r#"{"isLoggedIn":false}"#).is_none() && gog_session("<html>").is_none());
        assert!(ubi_session(r#"{"ticket":"t","sessionId":"s","userId":"u","expiration":"2099-01-02T03:04:05.1234567Z"}"#).is_some());
        assert!(ubi_session(r#"{"ticket":"t","sessionId":"s","userId":"u","expiration":"2020-01-02T03:04:05Z"}"#).is_none(), "an old one");
        assert!(ea_session(r#"{"error":"login_required"}"#).is_none() && ea_session(r#"{"access_token":"x","expires_in":"3599"}"#).is_some());
    }

    #[test]
    fn lists_of_each_store() {
        let g = gog_list(&v(r#"{"items":[{"achievement_id":"5","achievement_key":"WIN","name":"Winner","description":"Win once","image_url_unlocked":"https://images.gog.com/a.jpg","visible":true,"rarity":12.5,"date_unlocked":"2024-03-01T10:00:00+0000"},{"achievement_id":"6","name":"Secret","visible":false,"date_unlocked":null}]}"#));
        assert_eq!((g.len(), g[0].key.as_str(), g[0].at, g[0].pct, g[1].hidden, g[1].at), (2, "WIN", Some(1_709_287_200), Some(12.5), true, None));
        let all = v(r#"{"data":{"Achievement":{"productAchievementsRecordBySandbox":{"productId":"p","achievements":[{"achievement":{"name":"A1","hidden":false,"unlockedDisplayName":"First","unlockedDescription":"d","unlockedIconLink":"https://x/i.png","rarity":{"percent":3.2}}},{"achievement":{"name":"A2","hidden":true,"unlockedDisplayName":"Second"}}]}}}}"#);
        let mine = v(r#"{"data":{"PlayerProfile":{"playerProfile":{"productAchievements":{"data":{"playerAchievements":[{"playerAchievement":{"achievementName":"A2","unlocked":true,"unlockDate":"2024-03-01T10:00:00.000Z"}},{"playerAchievement":{"achievementName":"A1","unlocked":false}}]}}}}}}"#);
        let e = epic_list(&all, &mine);
        assert_eq!((e[0].at, e[1].at, e[0].name.as_str(), e[1].hidden), (None, Some(1_709_287_200), "First", true));
        let a = ea_list(&v(r#"{"data":{"achievements":[{"id":"x","achievements":[{"id":"1","name":"One","description":"d","awardCount":1,"date":"2024-03-01T10:00:00.000Z"},{"id":"2","name":"Two","awardCount":0,"date":"1970-01-01T00:00:00Z"}]}]}}"#));
        assert_eq!((a.len(), a[0].at, a[1].at), (2, Some(1_709_287_200), None));
        let u = ubi_list(&v(r#"{"data":{"game":{"viewer":{"meta":{"achievements":{"nodes":[{"achievementId":7,"title":"T","icon":"https://x/y.png","viewer":{"meta":{"isCompleted":true,"completionDate":"2024-03-01T10:00:00Z"}}},{"achievementId":8,"title":"U","viewer":{"meta":{"isCompleted":false}}}]}}}}}}"#));
        assert_eq!((u[0].key.as_str(), u[0].at, u[1].at), ("7", Some(1_709_287_200), None));
        for t in ["null", "{}", "[]", r#"{"data":null}"#, r#"{"items":[1,null,{}]}"#] {
            let t = v(t);
            assert!(gog_list(&t).is_empty() && epic_list(&t, &t).is_empty() && ea_list(&t).is_empty() && ubi_list(&t).is_empty() && ea_owned(&t).is_empty() && ubi_spaces(&t).is_empty());
        }
    }

    #[test]
    fn xbox_answers() {
        assert!(xbox_cookie("XBXXtkhttp%3A%2F%2Fxboxlive.com") && xbox_cookie("XBXXtkhttp://xboxlive.com/") && !xbox_cookie("XBXXtkhttp://gssv.xboxlive.com/"));
        assert_eq!((unescape("a%7Bb%"), unescape("%zz")), ("a{b%".into(), "%zz".into()));
        let t = xbox_ticket(&v(&unescape("%7B%22Token%22%3A%22abc%22%2C%22UserClaims%22%3A%7B%22uhs%22%3A%2212%22%7D%7D"))).unwrap();
        assert!(t.token == "abc" && t.id == "12");
        assert!(xbox_ticket(&v(r#"{"Token":"abc","DisplayClaims":{"xui":[{"uhs":"77"}]}}"#)).is_some_and(|t| t.id == "77"));
        assert!(xbox_ticket(&v(r#"{"Token":"a b","UserClaims":{"uhs":"12"}}"#)).is_none() && xbox_ticket(&v("{}")).is_none());
        let l = xbox_titles(&v(r#"{"titles":[{"titleId":"2030093255","pfn":"Microsoft.624F8B84B80_8wekyb3d8bbwe","type":"Game","name":"Forza Horizon 5","displayImage":"http://store-images.s-microsoft.com/a","devices":["PC","XboxSeries"],"achievement":{"currentAchievements":31},"titleHistory":{"lastTimePlayed":"2024-03-01T10:00:00.1234567Z"}},{"titleId":"5","pfn":null,"type":"Game","name":"Old One","devices":["Xbox360"]},{"titleId":"9","type":"Application","name":"Movies"}]}"#));
        assert_eq!((l.len(), l[0].last, l[0].got, l[0].pc, l[1].pc, l[0].img.starts_with("https:")), (2, 1_709_287_200, 31, true, false, true));
        let w = |name: &str, launch: &str| Want { id: "x".into(), name: name.into(), num: String::new(), dir: String::new(), launch: launch.into() };
        assert_eq!(xbox_title(&w("Other name", r"shell:AppsFolder\Microsoft.624F8B84B80_8wekyb3d8bbwe!App"), &l).map(|t| t.id.as_str()), Some("2030093255"));
        assert_eq!(xbox_title(&w("Old One™", ""), &l).map(|t| t.id.as_str()), Some("5"));
        assert!(xbox_title(&w("Nothing", ""), &l).is_none());
        assert_eq!(xbox_minutes(&v(r#"{"statlistscollection":[{"stats":[{"name":"MinutesPlayed","titleid":"5","value":"754"},{"name":"MinutesPlayed","titleid":"6"}]}]}"#)), HashMap::from([("5".into(), 754)]));
        let a = xbox_list(&v(r#"{"achievements":[{"id":"1","name":"Welcome","progressState":"Achieved","progression":{"timeUnlocked":"2024-03-01T10:00:00.0000000Z"},"mediaAssets":[{"type":"Icon","url":"https://x/i.png"}],"isSecret":false,"description":"","lockedDescription":"Start","rarity":{"currentCategory":"Common","currentPercentage":63.4}},{"id":"2","name":"Later","progressState":"NotStarted","progression":{"timeUnlocked":"0001-01-01T00:00:00Z"},"isSecret":true}]}"#));
        assert_eq!((a.len(), a[0].at, a[0].pct, a[0].desc.as_str(), a[1].at, a[1].hidden), (2, Some(1_709_287_200), Some(63.4), "Start", None, true));
        for t in ["null", "{}", "[]", r#"{"titles":[1,null],"achievements":[null,{}],"statlistscollection":[{}]}"#] {
            assert!(xbox_titles(&v(t)).is_empty() && xbox_list(&v(t)).is_empty() && xbox_minutes(&v(t)).is_empty());
        }
    }

    #[test]
    fn what_is_owned() {
        let o = ea_owned(&v(r#"{"data":{"me":{"ownedGameProducts":{"items":[{"originOfferId":"OFR.1","product":{"name":"Titanfall™ 2","baseItem":{"gameType":"BASE_GAME"}}},{"originOfferId":"OFR.2","product":{"name":"Titanfall 2","baseItem":{"gameType":"BASE_GAME"}}},{"originOfferId":"OFR.3","product":{"name":"Pack","baseItem":{"gameType":"EXPANSION"}}}]}}}}"#));
        assert_eq!(o, [("OFR.1".to_string(), "Titanfall 2".to_string())]);
        assert_eq!(ubi_spaces(&v(r#"{"entitlements":[{"productId":720,"type":"Game","spaceId":"s"},{"productId":1,"type":"dlc","spaceId":"t"}]}"#)).get("720").map(String::as_str), Some("s"));
        assert_eq!(sandbox("com.epicgames.launcher://apps/calluna%3Aitem%3Aapp?action=launch"), Some("calluna"));
        assert_eq!(sandbox("com.epicgames.launcher://apps/App?action=launch"), None);
    }

    #[test]
    fn an_installed_gog_game_carries_its_number() {
        let t = Tmp::new("gogc");
        t.put("g/goggame-1207.info", r#"{"clientId":"4655","gameId":"1207"}"#);
        let w = |num: &str| Want { id: "x".into(), name: "x".into(), num: num.into(), dir: t.0.join("g").to_string_lossy().into(), launch: String::new() };
        assert_eq!(gog_client(&w("1207"), &t.0), Ok("4655".into()));
        assert_eq!(gog_client(&w("../../x"), &t.0), Err(Bad::None));
        t.put("gog-clients.json", r#"{"9":"","8":"77"}"#);
        assert_eq!((gog_client(&w("9"), &t.0), gog_client(&w("8"), &t.0)), (Err(Bad::None), Ok("77".into())));
    }

    #[test]
    fn stops_after_three_failures() {
        let games: Vec<Want> = (0..9).map(|i| Want { id: i.to_string(), name: String::new(), num: String::new(), dir: String::new(), launch: String::new() }).collect();
        let (mut got, n) = (Got::default(), AtomicUsize::new(0));
        assert!(each(Gog, &games, &mut got, |_| {}, |_| { n.fetch_add(1, Relaxed); Err(Bad::Other("no".into())) }).is_err() && (3..=6).contains(&n.load(Relaxed)));
        assert!(wrong().iter().any(|w| w == "GOG: no"));
        let n = AtomicUsize::new(0);
        assert_eq!(each(Gog, &games, &mut Got::default(), |_| {}, |_| { n.fetch_add(1, Relaxed); Err(Bad::Out) }), Err(Bad::Out));
        assert!(n.load(Relaxed) <= AT_ONCE);
        let done = AtomicUsize::new(0);
        assert_eq!(each(Gog, &games, &mut Got::default(), |k| { done.fetch_max(k, Relaxed); }, |_| Ok(vec![])), Ok(()));
        assert_eq!(done.load(Relaxed), 9);
    }
}

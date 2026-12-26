//! Achievements of GOG, Epic, EA, Ubisoft and Xbox, through one sign-in on each store's own page: in the owner's browser
//! (Epic, GOG and Xbox) or in a window of its own. The password goes to the store only. What the store gives to work with
//! stays in memory and is sent back to that same store and nowhere else. The key that renews it is kept in Windows
//! Credential Manager (`vault.rs`), and turning the store off removes it.

use crate::found::{str_of, Found};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};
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
/// Microsoft's own sign-in for Xbox. It ends on a bare page of theirs whose address carries the ticket, so it is known when it ended.
const XBOX_LOGIN: &str = "https://login.live.com/oauth20_authorize.srf?client_id=000000004C12AE6F&redirect_uri=https%3A%2F%2Flogin.live.com%2Foauth20_desktop.srf&response_type=token&scope=service%3A%3Auser.auth.xboxlive.com%3A%3AMBI_SSL";
const XBOX_QUIET: &str = "https://login.live.com/oauth20_authorize.srf?client_id=000000004C12AE6F&redirect_uri=https%3A%2F%2Flogin.live.com%2Foauth20_desktop.srf&response_type=token&scope=service%3A%3Auser.auth.xboxlive.com%3A%3AMBI_SSL&prompt=none";
/// What Epic's launcher says of itself, as every open launcher for Epic does. It is not a secret of anyone's account.
const EPIC_APP: &str = "34a02cf8f4414e29b15921876da36f9a:daafbccc737745039dffe53d94fc76cf";
const EPIC_CODE: &str = "https://www.epicgames.com/id/api/redirect?clientId=34a02cf8f4414e29b15921876da36f9a&responseType=code";
const EPIC_ASKS: &str = "https://launcher.store.epicgames.com/graphql";
/// The same for GOG Galaxy.
const GOG_APP: [(&str, &str); 2] = [("client_id", "46899977096215655"), ("client_secret", "9d85c43b1482497dbbce61f6e4aa173a433796eeae2ca8c5f6129f2dc4de46d9")];
const GOG_BACK: &str = "https://embed.gog.com/on_login_success?origin=client";
const GOG_LOGIN: &str = "https://auth.gog.com/auth?client_id=46899977096215655&redirect_uri=https%3A%2F%2Fembed.gog.com%2Fon_login_success%3Forigin%3Dclient&response_type=code&layout=client2";
const XBOX_APP: &str = "000000004C12AE6F";
const XBOX_SCOPE: &str = "service::user.auth.xboxlive.com::MBI_SSL";
const EA_LOGIN: &str = "https://accounts.ea.com/connect/auth?client_id=ORIGIN_JS_SDK&response_type=token&redirect_uri=nucleus:rest";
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
            Gog => GOG_LOGIN.into(),
            Epic => "https://www.epicgames.com/id/login?redirectUrl=https%3A%2F%2Fwww.epicgames.com%2Fid%2Fapi%2Fredirect%3FclientId%3D34a02cf8f4414e29b15921876da36f9a%26responseType%3Dcode".into(),
            Ea => EA_LOGIN.into(),
            Ubisoft => format!("https://connect.ubisoft.com/login?appId={UBI_APP}&genomeId=954e66a0-be1b-4aa0-9690-fb75201e4e9e&lang=en-US&nextUrl=https%3A%2F%2Fconnect.ubisoft.com%2Fsdk.html"),
            Xbox => XBOX_LOGIN.into(),
        }
    }
    /// A page of the store that opens without asking anything.
    fn quiet(self) -> &'static str {
        match self {
            Gog => GOG_LOGIN,
            Epic => EPIC_CODE,
            Ea => "https://accounts.ea.com/connect/auth?client_id=ORIGIN_JS_SDK&response_type=token&redirect_uri=nucleus:rest&prompt=none",
            Ubisoft => "https://connect.ubisoft.com/sdk.html",
            // the same page, which answers at once and never asks
            Xbox => XBOX_QUIET,
        }
    }
    /// The one address whose page may answer.
    fn origin(self) -> &'static str {
        match self {
            Gog => "https://embed.gog.com",
            Epic => "https://www.epicgames.com",
            Ea => "https://accounts.ea.com",
            Ubisoft => "https://connect.ubisoft.com",
            Xbox => "https://login.live.com",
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
        Ea => ea_session(&page(w, s.origin(), &GET.replace("U,", &format!("'{EA_TOKEN}',")))?),
        Ubisoft => ubi_session(&page(w, s.origin(), "return localStorage.getItem('PRODloginData')||''")?),
        // these answer with an address or a code, and `enter` reads that
        Xbox | Epic | Gog => None,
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

/// The code at the end of a sign-in at Epic or GOG. `Some(None)` is the last page with nobody signed in.
fn code_on(s: Store, w: &WebviewWindow) -> Option<Option<String>> {
    let at = w.url().ok()?;
    match s {
        Epic if at.host_str() == Some("www.epicgames.com") && at.path() == "/id/api/redirect" => {
            // asked again by the page, because a browser may show the answer in a way of its own
            Some(code_of(s, &page(w, s.origin(), "const x=new XMLHttpRequest;x.open('GET',location.href,false);x.send();return x.responseText")?))
        }
        Gog if at.host_str() == Some("embed.gog.com") => code_of(s, at.as_str()).map(Some),
        _ => None,
    }
}

/// Finds the code in what the owner pasted: Epic's whole page or GOG's whole address, or only the code itself.
fn code_of(s: Store, text: &str) -> Option<String> {
    let t = text.trim();
    let code = match s {
        Epic => {
            let from = t.find('{').unwrap_or(0);
            let to = t.rfind('}').map_or(t.len(), |i| i + 1);
            t.get(from..to).and_then(|t| serde_json::from_str::<Value>(t).ok()).filter(Value::is_object).map_or_else(|| t.trim_matches('"').to_string(), |v| str_of(&v, "authorizationCode"))
        }
        Gog => match tauri::Url::parse(t) {
            Ok(u) if u.host_str() == Some("embed.gog.com") => u.query_pairs().find(|(k, _)| k == "code")?.1.into_owned(),
            Ok(_) => return None,
            Err(_) => t.to_string(),
        },
        _ => return None,
    };
    let fits = match s {
        Epic => code.len() == 32 && code.bytes().all(|c| c.is_ascii_hexdigit()),
        _ => (20..1000).contains(&code.len()) && code.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_'),
    };
    fits.then_some(code)
}

/// What Epic, GOG and Microsoft answer when they let someone in: a ticket, and the key for the next one.
fn grant_session(s: Store, v: &Value) -> Option<Session> {
    let user = num(&v[if s == Epic { "account_id" } else { "user_id" }]);
    let left = v["expires_in"].as_u64().unwrap_or(1800);
    let x = Session { token: str_of(v, "access_token"), user, id: str_of(v, "refresh_token"), until: now() + left };
    let known = match s {
        Epic => x.user.len() == 32 && x.user.bytes().all(|c| c.is_ascii_hexdigit()),
        Gog => digits(&x.user),
        _ => true,
    };
    (known && !x.token.is_empty()).then_some(x)
}

/// Asks the store for a ticket with a code or with the key kept from the last time. `Bad::Out` is a store that does not take it.
fn grant(s: Store, data: &Path, kind: &str, what: (&str, &str)) -> Result<Session, Bad> {
    let web = crate::net::direct();
    let mut form = vec![("grant_type", kind), what];
    let r = match s {
        Epic => {
            form.push(("token_type", "eg1"));
            web.post("https://account-public-service-prod03.ol.epicgames.com/account/api/oauth/token").set("Authorization", &format!("Basic {}", base64_of(EPIC_APP.as_bytes()))).send_form(&form)
        }
        Gog => {
            form.extend(GOG_APP);
            form.push(("redirect_uri", GOG_BACK));
            let mut r = web.get("https://auth.gog.com/token");
            for (k, v) in &form {
                r = r.query(k, v);
            }
            r.call()
        }
        Xbox => {
            form.extend([("client_id", XBOX_APP), ("scope", XBOX_SCOPE)]);
            web.post("https://login.live.com/oauth20_token.srf").send_form(&form)
        }
        _ => return Err(Bad::Out),
    };
    let v: Value = match r {
        Ok(a) => a.into_json().map_err(|_| Bad::Other("the answer could not be read".into()))?,
        Err(ureq::Error::Status(n, a)) => {
            let v: Value = a.into_json().unwrap_or_default();
            let why = [str_of(&v, "errorCode"), str_of(&v, "error")].into_iter().find(|e| !e.is_empty()).unwrap_or_default();
            return Err(match why.rsplit('.').next().unwrap_or_default() {
                "authorization_pending" | "slow_down" => Bad::None,
                "corrective_action_required" => Bad::Other("Epic wants you to confirm something on your account first. Open epicgames.com, then sign in again".into()),
                _ if n == 429 || n >= 500 => Bad::Other(format!("the store answered with error {n}")),
                _ => Bad::Out,
            });
        }
        // the address is left out: it carries the code
        Err(ureq::Error::Transport(t)) => return Err(Bad::Other(format!("the store could not be reached ({})", t.kind()))),
    };
    let mut x = grant_session(s, &v).ok_or_else(|| Bad::Other("the answer could not be read".into()))?;
    if !x.id.is_empty() {
        if let Err(e) = crate::vault::set(data, s.name(), &x.id) {
            // it still works until Loadout closes
            note(s, &format!("the sign-in could not be kept: {e}"));
        }
    }
    x.id.clear();
    if s == Xbox { xbox_enter(&x.token).map_err(Bad::Other) } else { Ok(x) }
}

fn base64_of(b: &[u8]) -> String {
    const A: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    b.chunks(3).flat_map(|c| {
        let n = (c[0] as usize) << 16 | (*c.get(1).unwrap_or(&0) as usize) << 8 | *c.get(2).unwrap_or(&0) as usize;
        (0..4).map(move |i| if i > c.len() { '=' } else { A[n >> (18 - 6 * i) & 63] as char })
    }).collect()
}

/// Signs in with what was kept. `None` when nothing is kept, or when the store does not take it any more.
fn renew(s: Store, data: &Path) -> Result<Option<Session>, String> {
    let Some(key) = crate::vault::get(data, s.name()).filter(|_| matches!(s, Epic | Gog | Xbox)) else { return Ok(None) };
    match grant(s, data, "refresh_token", ("refresh_token", &key)) {
        Ok(x) => Ok(Some(x)),
        Err(Bad::Other(e)) => Err(e),
        Err(_) => {
            crate::vault::forget(data, s.name());
            Ok(None)
        }
    }
}

/// The page to open in the owner's own browser. Both end on a page that carries a code, which the owner pastes in Loadout.
pub fn browser(store: &str) -> Result<String, String> {
    match Store::of(store)? {
        s @ (Epic | Gog) => Ok(s.login()),
        _ => Err("This store does not let a browser sign in for Loadout".into()),
    }
}

/// The owner changed their mind while Loadout waits.
static STOP: AtomicBool = AtomicBool::new(false);
pub fn stop(app: &AppHandle, store: &str) -> Result<(), String> {
    STOP.store(true, Relaxed);
    if let Some(w) = app.get_webview_window(Store::of(store)?.window()) {
        let _ = w.destroy();
    }
    Ok(())
}

/// Microsoft's sign-in for a second device: the owner says yes in the browser, and nothing has to be copied.
fn xbox_browser(app: &AppHandle, data: &Path) -> Result<Option<Session>, String> {
    let far = |e: &str| format!("Microsoft could not be reached ({e})");
    let v: Value = crate::net::direct().post("https://login.live.com/oauth20_connect.srf").send_form(&[("client_id", XBOX_APP), ("scope", XBOX_SCOPE), ("response_type", "device_code")]).map_err(|e| match e {
        ureq::Error::Status(n, _) => far(&format!("error {n}")),
        ureq::Error::Transport(t) => far(&t.kind().to_string()),
    })?.into_json().map_err(|_| far("its answer could not be read"))?;
    let (code, device) = (str_of(&v, "user_code"), str_of(&v, "device_code"));
    if code.is_empty() || device.is_empty() || !code.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-') {
        return Err(far("its answer could not be read"));
    }
    say(app, Xbox, &format!("code:{code}"), 0);
    crate::start(&format!("https://login.live.com/oauth20_remoteconnect.srf?otc={code}"), "", None)?;
    let end = Instant::now() + Duration::from_secs(v["expires_in"].as_u64().unwrap_or(900).min(900));
    let step = v["interval"].as_u64().unwrap_or(5).clamp(3, 15) * 1000;
    let mut lost = 0;
    while Instant::now() < end {
        for _ in 0..step / 250 {
            std::thread::sleep(Duration::from_millis(250));
            if STOP.load(Relaxed) {
                return Ok(None);
            }
        }
        match grant(Xbox, data, "urn:ietf:params:oauth:grant-type:device_code", ("device_code", &device)) {
            Ok(x) => return Ok(Some(x)),
            Err(Bad::None) => lost = 0,
            Err(Bad::Out) => return Ok(None),
            Err(Bad::Other(e)) => {
                lost += 1;
                if lost > 3 || e.contains("Xbox") {
                    note(Xbox, &e);
                    return Err(e);
                }
            }
        }
    }
    Err("The sign-in took too long. Try again".into())
}

/// Opens the store and waits until it knows the owner. Visible, the owner has ten minutes and can close the window.
fn enter(app: &AppHandle, data: &Path, s: Store, visible: bool) -> Result<Option<Session>, String> {
    let w = open(app, s.window(), &format!("Sign in to {}", s.name()), &if visible { s.login() } else { s.quiet().into() }, visible)?;
    if visible {
        say(app, s, "wait", 0);
    }
    let out = wait_for(app, data, s, &w, visible);
    let _ = w.destroy();
    out
}

fn wait_for(app: &AppHandle, data: &Path, s: Store, w: &WebviewWindow, visible: bool) -> Result<Option<Session>, String> {
    let end = Instant::now() + Duration::from_secs(if visible { 600 } else { 25 });
    let (mut resumed, mut turn, mut wiped) = (false, 0, 0);
    let step = Duration::from_millis(if matches!(s, Ubisoft) { 1500 } else { 400 });
    while Instant::now() < end && app.get_webview_window(s.window()).is_some() {
        std::thread::sleep(step);
        turn += 1;
        if s == Xbox {
            match xbox_end(w) {
                Some(Ended::Ticket(ticket)) => {
                    let _ = w.hide();
                    return xbox_enter(&ticket).map(Some).inspect_err(|e| note(s, e));
                }
                Some(Ended::No(why)) => {
                    // "access_denied" is the owner saying no. Anything else is worth telling
                    if visible {
                        note(s, &why);
                        if why != "access_denied" {
                            return Err(format!("Microsoft did not finish the sign-in ({why})"));
                        }
                    }
                    return Ok(None);
                }
                // Microsoft wipes the address after a few seconds. Asked again, it answers at once
                Some(Ended::Wiped) if wiped < 3 => {
                    wiped += 1;
                    let to = if visible { s.login() } else { s.quiet().into() };
                    let _ = w.navigate(to.parse().map_err(|_| "bad address")?);
                }
                Some(Ended::Wiped) => {
                    note(s, "the ticket was gone each time");
                    return Err("Xbox signed you in, but its answer could not be read. Try again".into());
                }
                None => {}
            }
        }
        match code_on(s, w) {
            Some(Some(code)) => {
                let _ = w.hide();
                return use_code(s, data, &code).map(Some);
            }
            Some(None) if !visible => return Ok(None),
            _ => {}
        }
        if let Some(x) = who(s, w) {
            return Ok(Some(x));
        }
        if s == Ubisoft && !visible && turn >= 2 {
            if !resumed {
                if page(w, s.origin(), "return localStorage.getItem('PRODrememberMe')?'yes':''").is_none() {
                    break;
                }
                resumed = true;
                let _ = w.navigate(s.login().parse().map_err(|_| "bad address")?);
            } else if page(w, s.origin(), RESUME).as_deref() == Some("no") {
                break;
            }
        }
        // the page is there and nobody is signed in
        if !visible && s != Ubisoft && turn >= 40 {
            break;
        }
    }
    Ok(None)
}

fn use_code(s: Store, data: &Path, code: &str) -> Result<Session, String> {
    grant(s, data, "authorization_code", ("code", code)).map_err(|e| {
        let e = match e {
            Bad::Other(e) => e,
            _ => format!("{} did not take this code. It works once and for a few minutes, so open the page again", s.name()),
        };
        note(s, &e);
        e
    })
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
const EPIC_MINE: &str = "query PlayerAchievement($EpicAccountId: String!, $SandboxId: String!) { PlayerAchievement { playerAchievementGameRecordsBySandbox(epicAccountId: $EpicAccountId, sandboxId: $SandboxId) { records { playerAchievements { playerAchievement { achievementName unlocked unlockDate } } } } } }";

fn epic_list(all: &Value, mine: &Value) -> Vec<Ach> {
    let at: HashMap<String, u64> = mine["data"]["PlayerAchievement"]["playerAchievementGameRecordsBySandbox"]["records"].as_array().into_iter().flatten().flat_map(|r| r["playerAchievements"].as_array().into_iter().flatten()).map(|a| &a["playerAchievement"]).filter(|a| a["unlocked"] == true).map(|a| (str_of(a, "achievementName"), unix(&str_of(a, "unlockDate")))).collect();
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

/// How many games a store is asked about at the same time.
const AT_ONCE: usize = 4;

/// A question to the address that Epic's own launcher asks. It gives the list of a game to anyone, and the owner's part with their ticket.
fn epic_ask(q: &str, v: Value, s: Option<&Session>) -> Result<Value, Bad> {
    let mut turn = 0;
    loop {
        // this address only talks to what calls itself a launcher
        let mut r = crate::net::direct().post(EPIC_ASKS).set("User-Agent", concat!("EpicGamesLauncher Loadout/", env!("CARGO_PKG_VERSION")));
        if let Some(s) = s {
            r = r.set("Authorization", &format!("Bearer {}", s.token));
        }
        turn += 1;
        match ask(r, Some(json!({ "query": q, "variables": v }))) {
            Err(Bad::Other(e)) if e.ends_with("429") && turn < 4 => std::thread::sleep(Duration::from_secs(5 * turn)),
            // without a ticket nobody can be signed out
            Err(Bad::Out) if s.is_none() => return Err(Bad::Other("the store refused the question".into())),
            Ok(v) if v["data"].is_null() => return Err(Bad::Other("the store did not understand the question".into())),
            a => return a,
        }
    }
}

fn epic(g: &Want, s: &Session) -> Result<Vec<Ach>, Bad> {
    let space = sandbox(&g.launch).ok_or(Bad::None)?;
    let all = epic_ask(EPIC_LIST, json!({ "SandboxId": space, "Locale": "en" }), None)?;
    if all["data"]["Achievement"]["productAchievementsRecordBySandbox"]["achievements"].as_array().is_none_or(|a| a.is_empty()) {
        return Err(Bad::None);
    }
    let mine = epic_ask(EPIC_MINE, json!({ "EpicAccountId": s.user, "SandboxId": space }), Some(s))?;
    // without the owner's part every game would look untouched
    if !mine["data"]["PlayerAchievement"]["playerAchievementGameRecordsBySandbox"].is_object() {
        return Err(Bad::Other("Epic did not share your achievements".into()));
    }
    Ok(epic_list(&all, &mine))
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

/// How Microsoft's sign-in ended.
#[derive(Debug, PartialEq)]
enum Ended {
    Ticket(String),
    /// Nobody is signed in, or the owner said no.
    No(String),
    /// The answer was there and is gone.
    Wiped,
}

/// Reads the address the window is on. Only Microsoft's own last page counts, and `None` is a sign-in that still goes on.
fn xbox_ended(at: &tauri::Url) -> Option<Ended> {
    if at.scheme() != "https" || at.host_str() != Some("login.live.com") || at.path() != "/oauth20_desktop.srf" {
        return None;
    }
    let told: HashMap<String, String> = tauri::Url::parse(&format!("https://x/?{}", at.fragment().unwrap_or_default())).ok()?.query_pairs().into_owned().collect();
    Some(match (told.get("access_token").filter(|t| !t.is_empty()), told.get("error")) {
        (Some(t), _) => Ended::Ticket(t.clone()),
        (None, Some(e)) => Ended::No(e.chars().filter(|c| c.is_ascii_alphabetic() || *c == '_').take(40).collect()),
        _ => Ended::Wiped,
    })
}

fn xbox_end(w: &WebviewWindow) -> Option<Ended> {
    match xbox_ended(&w.url().ok()?)? {
        // the window may give its address without the part that matters, and the page itself knows it
        Ended::Wiped => {
            let mut at = w.url().ok()?;
            at.set_fragment(page(w, Xbox.origin(), "return location.hash.slice(1)").as_deref());
            xbox_ended(&at)
        }
        e => Some(e),
    }
}

/// Changes Microsoft's ticket for one that Xbox's services take, and says whose it is.
fn xbox_enter(ticket: &str) -> Result<Session, String> {
    let ask = |url: &str, body: Value| -> Result<Value, String> {
        match crate::net::direct().post(url).set("x-xbl-contract-version", "1").set("Accept", "application/json").send_json(body) {
            Ok(a) => serde_json::from_str(&a.into_string().map_err(|e| e.to_string())?).map_err(|_| "The answer from Xbox could not be read".into()),
            Err(ureq::Error::Status(n, a)) => Err(xbox_no(n, &a.into_string().unwrap_or_default())),
            // the address is left out, as everywhere here
            Err(ureq::Error::Transport(t)) => Err(format!("Xbox could not be reached ({})", t.kind())),
        }
    };
    let user = ask("https://user.auth.xboxlive.com/user/authenticate", json!({ "RelyingParty": "http://auth.xboxlive.com", "TokenType": "JWT", "Properties": { "AuthMethod": "RPS", "SiteName": "user.auth.xboxlive.com", "RpsTicket": format!("t={ticket}") } }))?;
    let own = ask("https://xsts.auth.xboxlive.com/xsts/authorize", json!({ "RelyingParty": "http://xboxlive.com", "TokenType": "JWT", "Properties": { "UserTokens": [str_of(&user, "Token")], "SandboxId": "RETAIL" } }))?;
    xbox_session(&own).ok_or_else(|| "The answer from Xbox could not be read".into())
}

/// Why Xbox did not let the account in, in words the owner can do something with.
fn xbox_no(status: u16, body: &str) -> String {
    match serde_json::from_str::<Value>(body).ok().and_then(|v| v["XErr"].as_u64()) {
        Some(2_148_916_233) => "This Microsoft account has no Xbox profile yet. Make one on xbox.com, then sign in again".into(),
        Some(2_148_916_235) => "Xbox does not let accounts from this country in".into(),
        Some(2_148_916_236 | 2_148_916_237) => "Xbox wants to check your age first. Sign in on xbox.com, then try again".into(),
        Some(2_148_916_238) => "This is a child account, and a parent has to allow it in Xbox's family settings".into(),
        Some(e) => format!("Xbox did not let this account in (error {e})"),
        None => format!("Xbox did not take the sign-in (error {status})"),
    }
}

fn xbox_session(v: &Value) -> Option<Session> {
    let (token, me) = (str_of(v, "Token"), &v["DisplayClaims"]["xui"][0]);
    let (id, user) = (num(&me["uhs"]), num(&me["xid"]));
    (digits(&id) && digits(&user) && !token.is_empty() && token.bytes().all(|c| c.is_ascii_graphic())).then(|| Session { token, id, user, until: now() + 3000 })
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

/// How the owner wants to sign in. Nobody is asked anything with `Quiet`.
#[derive(Clone, Copy)]
pub enum How<'a> {
    Quiet,
    Window,
    Browser,
    /// What the owner pasted from the browser.
    Pasted(&'a str),
}

/// The achievements of these games as the store has them. `None` when the owner is not signed in, or gave up.
pub fn read(app: &AppHandle, data: &Path, store: &str, games: &[Want], how: How) -> Result<Option<Got>, String> {
    let s = Store::of(store)?;
    let _one = hold(&ONE);
    STOP.store(false, Relaxed);
    let had = hold(&KNOWN).as_ref().and_then(|k| k.get(&s).cloned()).filter(|k| k.until > now() + 60);
    let old = had.is_some();
    let ses = match (how, had) {
        (How::Pasted(t), _) => Some(use_code(s, data, &code_of(s, t).ok_or("This is not what the page showed. Copy all of it and paste it here")?)?),
        (How::Browser, _) if s == Xbox => xbox_browser(app, data)?,
        (How::Browser, _) => return Err("This store does not let a browser sign in for Loadout".into()),
        (How::Window, _) => enter(app, data, s, true)?,
        (How::Quiet, Some(h)) => Some(h),
        (How::Quiet, None) => match renew(s, data)? {
            Some(x) => Some(x),
            None => enter(app, data, s, false)?,
        },
    };
    let Some(ses) = ses else { return Ok(None) };
    if !matches!(how, How::Quiet) {
        say(app, s, "in", 0);
    }
    let got = read_with(app, data, s, games, &ses)?;
    if got.is_some() || !old {
        return Ok(got);
    }
    // the ticket was from before and the store ended it early. The key may still give a new one
    match renew(s, data)? {
        Some(x) => read_with(app, data, s, games, &x),
        None => Ok(None),
    }
}

fn read_with(app: &AppHandle, data: &Path, s: Store, games: &[Want], ses: &Session) -> Result<Option<Got>, String> {
    let mut got = Got::default();
    let tell = |n: usize| say(app, s, "read", n);
    let end = (|| match s {
        Gog => each(s, games, &mut got, tell, |g| gog(g, ses, data)),
        Epic => each(s, games, &mut got, tell, |g| epic(g, ses)),
        Ea => {
            let v = ea_ask(EA_OWNED, json!({ "locale": "DEFAULT", "entitlementEnabled": false, "storefronts": ["EA"], "type": ["DIGITAL_FULL_GAME", "PACKAGED_FULL_GAME"], "platforms": ["PC"], "limit": 9999 }), ses)?;
            let (psd, own) = (num(&v["data"]["me"]["player"]["psd"]), ea_owned(&v));
            if psd.is_empty() {
                return Err(Bad::Out);
            }
            let known: HashSet<String> = games.iter().flat_map(|g| [plain(&g.name), g.num.clone()]).collect();
            got.games = own.iter().filter(|(o, n)| !known.contains(o) && !known.contains(&plain(n))).map(|(o, n)| Found { src: "ea", id: o.clone(), name: n.clone(), launch: format!("origin2://game/launch?offerIds={o}"), ..Default::default() }).collect();
            each(s, games, &mut got, tell, |g| {
                let offer = own.iter().find(|(o, n)| *o == g.num || plain(n) == plain(&g.name)).map(|o| o.0.clone()).ok_or(Bad::None)?;
                Ok(ea_list(&ea_ask(EA_LIST, json!({ "offerId": offer, "playerPsd": psd, "locale": "US" }), ses)?))
            })
        }
        Xbox => {
            let all = xbox_history(ses)?;
            got.times = games.iter().filter_map(|g| xbox_title(g, &all).map(|t| (g.id.clone(), (t.minutes, t.last)))).collect();
            let end = each(s, games, &mut got, tell, |g| xbox(&xbox_title(g, &all).ok_or(Bad::None)?.id, ses));
            got.played = all;
            end
        }
        Ubisoft => {
            let web = crate::net::direct();
            // the page's ticket is for the page: Ubisoft gives another one for its games
            let r = ask(ubi(web.put(&format!("{UBI}v3/profiles/sessions")), ses).set("Ubi-RequestedPlatformType", "uplay"), Some(json!({ "rememberMe": false })))?;
            let new = ubi_session(&r.to_string()).ok_or(Bad::Out)?;
            let at = ubi_spaces(&ask(ubi(web.get("https://api-ubiservices.ubi.com/v1/profiles/me/global/ubiconnect/entitlement/api/entitlements"), &new), None)?);
            each(s, games, &mut got, tell, |g| {
                let space = at.get(&g.num).ok_or(Bad::None)?;
                let v = json!({ "operationName": "GetAchievements", "query": UBI_LIST, "variables": { "spaceId": space, "productId": g.num.parse::<u64>().unwrap_or(0) } });
                Ok(ubi_list(&ask(ubi(web.post(&format!("{UBI}v1/profiles/me/uplay/graphql")), &new), Some(v))?))
            })
        }
    })();
    match end {
        Ok(()) => {
            hold(&KNOWN).get_or_insert_default().insert(s, ses.clone());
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
pub fn forget(app: &AppHandle, data: &Path, store: &str) -> Result<(), String> {
    let s = Store::of(store)?;
    STOP.store(true, Relaxed);
    let _one = hold(&ONE);
    if let Some(k) = hold(&KNOWN).as_mut() {
        k.remove(&s);
    }
    if let Some(w) = app.get_webview_window(s.window()) {
        let _ = w.destroy();
    }
    crate::vault::forget(data, s.name());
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
        let e = grant_session(Epic, &v(r#"{"access_token":"eg1~a","expires_in":28800,"refresh_token":"eg1~b","account_id":"0123456789abcdef0123456789abcdef"}"#)).unwrap();
        assert!(e.token == "eg1~a" && e.id == "eg1~b" && e.until > now() + 28000);
        let g = grant_session(Gog, &v(r#"{"access_token":"t","expires_in":3600,"user_id":"48","refresh_token":"r"}"#)).unwrap();
        assert!(g.user == "48" && g.until > now() + 3000 && g.until < now() + 4000);
        for bad in ["{}", r#"{"access_token":"t"}"#, r#"{"access_token":"","user_id":"48","account_id":"x"}"#] {
            assert!(grant_session(Gog, &v(bad)).is_none() && grant_session(Epic, &v(bad)).is_none(), "{bad}");
        }
        assert!(ubi_session(r#"{"ticket":"t","sessionId":"s","userId":"u","expiration":"2099-01-02T03:04:05.1234567Z"}"#).is_some());
        assert!(ubi_session(r#"{"ticket":"t","sessionId":"s","userId":"u","expiration":"2020-01-02T03:04:05Z"}"#).is_none(), "an old one");
        assert!(ea_session(r#"{"error":"login_required"}"#).is_none() && ea_session(r#"{"access_token":"x","expires_in":"3599"}"#).is_some());
    }

    #[test]
    fn the_code_from_the_browser() {
        let c = "0123456789abcdef0123456789abcdef";
        let whole = format!(r#"{{"warning":"Do not share","redirectUrl":"https://localhost/launcher/authorized?code={c}","authorizationCode":"{c}","exchangeCode":null,"sid":null}}"#);
        for t in [whole.as_str(), &format!("Pretty-print\n{whole}\n"), &format!(" {c} "), &format!("\"{c}\"")] {
            assert_eq!(code_of(Epic, t).as_deref(), Some(c), "{t}");
        }
        for t in ["", "}{", "hello", r#"{"authorizationCode":null}"#] {
            assert!(code_of(Epic, t).is_none(), "{t}");
        }
        let g = "abc_DEF-0123456789abcdefgh";
        assert_eq!(code_of(Gog, &format!("https://embed.gog.com/on_login_success?origin=client&code={g}")).as_deref(), Some(g));
        assert_eq!(code_of(Gog, g).as_deref(), Some(g));
        for t in ["", "https://embed.gog.com/on_login_success?origin=client", "https://evil.example/?code=abc_DEF-0123456789abcdefgh", "two words that are long enough"] {
            assert!(code_of(Gog, t).is_none(), "{t}");
        }
        assert_eq!((base64_of(b"a"), base64_of(b"ab"), base64_of(b"abc:")), ("YQ==".into(), "YWI=".into(), "YWJjOg==".into()));
    }

    /// `cargo test real_stores -- --ignored`: asks the real addresses, without an account.
    #[test]
    #[ignore]
    fn real_stores_answer() {
        let t = Tmp::new("grant");
        for s in [Epic, Gog, Xbox] {
            for (kind, k) in [("refresh_token", "refresh_token"), ("authorization_code", "code")] {
                assert_eq!(grant(s, &t.0, kind, (k, "0123456789abcdef0123456789abcdef")).err(), Some(Bad::Out), "{} {kind}", s.name());
            }
        }
        let all = epic_ask(EPIC_LIST, json!({ "SandboxId": "9773aa1aa54f4f7b80e44bef04986cea", "Locale": "en" }), None).unwrap();
        let l = epic_list(&all, &Value::Null);
        assert!(l.len() > 10 && l.iter().all(|a| !a.name.is_empty() && a.at.is_none()));
        let nobody = Session { token: "x".into(), user: "0123456789abcdef0123456789abcdef".into(), ..Default::default() };
        println!("epic, a wrong ticket: {:?}", epic_ask(EPIC_MINE, json!({ "EpicAccountId": nobody.user, "SandboxId": "9773aa1aa54f4f7b80e44bef04986cea" }), Some(&nobody)));
        println!("epic, no ticket: {:?}", epic_ask(EPIC_MINE, json!({ "EpicAccountId": nobody.user, "SandboxId": "9773aa1aa54f4f7b80e44bef04986cea" }), None));
    }

    #[test]
    fn lists_of_each_store() {
        let g = gog_list(&v(r#"{"items":[{"achievement_id":"5","achievement_key":"WIN","name":"Winner","description":"Win once","image_url_unlocked":"https://images.gog.com/a.jpg","visible":true,"rarity":12.5,"date_unlocked":"2024-03-01T10:00:00+0000"},{"achievement_id":"6","name":"Secret","visible":false,"date_unlocked":null}]}"#));
        assert_eq!((g.len(), g[0].key.as_str(), g[0].at, g[0].pct, g[1].hidden, g[1].at), (2, "WIN", Some(1_709_287_200), Some(12.5), true, None));
        let all = v(r#"{"data":{"Achievement":{"productAchievementsRecordBySandbox":{"productId":"p","achievements":[{"achievement":{"name":"A1","hidden":false,"unlockedDisplayName":"First","unlockedDescription":"d","unlockedIconLink":"https://x/i.png","rarity":{"percent":3.2}}},{"achievement":{"name":"A2","hidden":true,"unlockedDisplayName":"Second"}}]}}}}"#);
        let mine = v(r#"{"data":{"PlayerAchievement":{"playerAchievementGameRecordsBySandbox":{"records":[{"playerAchievements":[{"playerAchievement":{"achievementName":"A2","unlocked":true,"unlockDate":"2024-03-01T10:00:00.000Z"}},{"playerAchievement":{"achievementName":"A1","unlocked":false}}]}]}}}}"#);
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
        let end = |u: &str| xbox_ended(&u.parse().unwrap());
        assert_eq!(end("https://login.live.com/oauth20_desktop.srf?lc=1033#access_token=EwA%2bB%2f1%3d%3d&token_type=bearer&expires_in=86400&user_id=ab"), Some(Ended::Ticket("EwA+B/1==".into())));
        assert_eq!(end("https://login.live.com/oauth20_desktop.srf?lc=1033#error=login_required&error_description=Silent"), Some(Ended::No("login_required".into())));
        assert_eq!(end("https://login.live.com/oauth20_desktop.srf?removed=true"), Some(Ended::Wiped));
        for u in [XBOX_LOGIN, XBOX_QUIET, "https://www.xbox.com/en-US/#access_token=x", "https://login.live.com.evil.example/oauth20_desktop.srf#access_token=x", "http://login.live.com/oauth20_desktop.srf#access_token=x"] {
            assert_eq!(end(u), None, "{u}");
        }
        assert_eq!(XBOX_QUIET, format!("{XBOX_LOGIN}&prompt=none"));
        let s = xbox_session(&v(r#"{"Token":"abc","DisplayClaims":{"xui":[{"uhs":"77","xid":"2533"}]}}"#)).unwrap();
        assert_eq!((s.token.as_str(), s.id.as_str(), s.user.as_str()), ("abc", "77", "2533"));
        assert!(xbox_session(&v(r#"{"Token":"a b","DisplayClaims":{"xui":[{"uhs":"77","xid":"2533"}]}}"#)).is_none() && xbox_session(&v("{}")).is_none());
        assert!(xbox_no(401, r#"{"XErr":2148916233}"#).contains("no Xbox profile") && xbox_no(401, "").contains("401"));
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

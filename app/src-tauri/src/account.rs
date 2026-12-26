//! The owner's Steam account, through Steam's own sign-in page in a window of its own.
//! The password goes to Steam only. The app asks the signed-in store what is owned and wished for.

use serde::{Deserialize, Serialize};
use std::sync::{mpsc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const WINDOW: &str = "steam";
const STORE: &str = "https://store.steampowered.com/";
/// One job at a time uses the window.
static ONE: Mutex<()> = Mutex::new(());

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Library {
    #[serde(rename(deserialize = "rgOwnedApps"), default)]
    pub owned: Vec<u64>,
    #[serde(rename(deserialize = "rgWishlist"), default)]
    pub wish: Vec<u64>,
}

/// Runs one request in the store's own page, with the owner's sign-in, and gives back what the store said.
/// Only the store itself is asked, so no other site's page can stand in for the answer.
fn request(w: &WebviewWindow, body: &str) -> Option<String> {
    let (send, got) = mpsc::channel();
    let js = format!("(()=>{{if(location.origin!=='https://store.steampowered.com')return '';const x=new XMLHttpRequest;{body};return x.responseText}})()");
    w.eval_with_callback(js, move |answer| {
        let _ = send.send(answer);
    })
    .ok()?;
    serde_json::from_str(&got.recv_timeout(Duration::from_secs(8)).ok()?).ok()
}

fn ask(w: &WebviewWindow) -> Option<Library> {
    let body = request(w, "x.open('GET','/dynamicstore/userdata/?t='+Date.now(),false);x.send()")?;
    let l: Library = serde_json::from_str(&body).ok()?;
    // signed out, the store answers with both lists empty
    (!l.owned.is_empty() || !l.wish.is_empty()).then_some(l)
}

fn signed_in(w: &WebviewWindow) -> bool {
    let url = STORE.parse().expect("a fixed address");
    w.cookies_for_url(url).map(|c| c.iter().any(|c| c.name() == "steamLoginSecure")).unwrap_or(false)
}

/// Steam's guard answers with a bare page of its own instead of the store. That says nothing about the sign-in.
fn denied(w: &WebviewWindow) -> bool {
    let (send, got) = mpsc::channel();
    let js = "location.origin==='https://store.steampowered.com'&&(document.title==='Access Denied'||/^\\s*Access Denied/.test(document.body?.innerText||'')&&document.body.innerText.length<600)";
    w.eval_with_callback(js, move |a| drop(send.send(a))).is_ok() && got.recv_timeout(Duration::from_secs(4)).is_ok_and(|a| a == "true")
}

fn cache(app: &AppHandle) -> std::path::PathBuf {
    crate::data(app).map(|d| d.join("cache")).unwrap_or_default()
}

const HOST: &str = "store.steampowered.com";
fn later(app: &AppHandle) -> String {
    crate::net::refused(&cache(app), HOST);
    "Steam is refusing this PC for now, usually after too many requests. Loadout stopped asking. Try again in an hour".into()
}

fn open(app: &AppHandle, visible: bool) -> Result<WebviewWindow, String> {
    if let Some(w) = app.get_webview_window(WINDOW) {
        if visible {
            let _ = w.show();
            let _ = w.set_focus();
        }
        return Ok(w);
    }
    let at = format!("{STORE}{}", if visible { "login/" } else { "about/" });
    WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::External(at.parse().map_err(|_| "bad address")?))
        .title("Sign in to Steam")
        .inner_size(960.0, 760.0)
        .center()
        .visible(visible)
        .build()
        .map_err(|e| e.to_string())
}

/// The same request that the heart on Steam's own pages sends. The number is a number, so nothing else can be asked with it.
fn change(app: u32, on: bool) -> String {
    let what = if on { "addtowishlist" } else { "removefromwishlist" };
    format!("const f=new FormData;f.append('sessionid',(document.cookie.match(/(?:^|; )sessionid=([^;]+)/)||[])[1]||'');f.append('appid','{app}');x.open('POST','/api/{what}',false);x.setRequestHeader('X-Requested-With','XMLHttpRequest');x.send(f)")
}

fn done(answer: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(answer).is_ok_and(|v| v["success"] == true || v["success"] == 1)
}

/// Opens the store out of sight, and waits until it knows the owner. Nothing comes back when the sign-in is over.
fn quietly<T>(app: &AppHandle, work: impl FnOnce(&WebviewWindow) -> T) -> Result<Option<T>, String> {
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    if crate::net::wait(&cache(app), HOST) > 0 {
        return Err("Steam asked this PC to wait".into());
    }
    let w = open(app, false)?;
    let end = Instant::now() + Duration::from_secs(30);
    let mut ready = false;
    while !ready && Instant::now() < end {
        std::thread::sleep(Duration::from_millis(1000));
        if denied(&w) {
            let _ = w.destroy();
            return Err(later(app));
        }
        let there = w.url().is_ok_and(|u| u.path().starts_with("/about"));
        if there && !signed_in(&w) {
            break;
        }
        ready = there && ask(&w).is_some();
    }
    let out = ready.then(|| work(&w));
    let _ = w.destroy();
    Ok(out)
}

/// Asks Steam's own API with the key that the store gave this page. The key stays inside the page: only the answer comes out.
/// `pick` is what is kept of the answer, called `r`.
fn api(w: &WebviewWindow, method: &str, args: &str, pick: &str) -> Option<serde_json::Value> {
    let body = format!(
        "const get=u=>{{x.open('GET',u,false);x.send();return JSON.parse(x.responseText)}};\
        try{{const k=get('/pointssummary/ajaxgetasyncconfig').data.webapi_token,me=JSON.parse(atob(k.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub,\
        r=get('https://api.steampowered.com/{method}/v1/?access_token='+encodeURIComponent(k)+'&steamid='+me+'{args}').response;return JSON.stringify({pick})}}catch(e){{return ''}}"
    );
    serde_json::from_str(&request(w, &body)?).ok()
}

/// What Steam remembers of the owner's play: each year it made a Replay for, by month and game, and when each game was first and last played.
#[derive(Debug, Default, Serialize)]
pub struct Replay {
    pub years: Vec<serde_json::Value>,
    pub times: serde_json::Value,
}

pub fn replay(app: &AppHandle, to: u16) -> Result<Option<Replay>, String> {
    // seconds when Steam gives them, and its share of the year (in hundredths of a percent) when it does not
    const YEAR: &str = "(p=>p&&p.games&&p.games.length?{year:Y,all:p.total_stats?.total_playtime_seconds||0,streak:p.playtime_streak?.longest_consecutive_days||0,\
        games:p.games.map(g=>[g.appid,g.stats?.total_playtime_seconds||0,g.stats?.total_playtime_percentagex100||0,g.stats?.total_sessions||0,g.rtime_first_played||0]),\
        months:(p.months||[]).map(m=>[m.rtime_month,m.stats?.total_playtime_seconds||0,m.stats?.total_playtime_percentagex100||0,(m.appid||[]).map(g=>[g.appid,g.stats?.total_playtime_seconds||0,g.stats?.total_playtime_percentagex100||0])])}:null)(r.stats?.playtime_stats)";
    quietly(app, |w| Replay {
        times: api(w, "IPlayerService/ClientGetLastPlayedTimes", "&min_last_played=0", "(r.games||[]).map(g=>[g.appid,g.playtime_forever||0,g.playtime_2weeks||0,g.first_playtime||0,g.last_playtime||0])").unwrap_or_default(),
        years: (2022..=to.clamp(2022, 2100)).filter_map(|y| api(w, "ISaleFeatureService/GetUserYearInReview", &format!("&year={y}"), &YEAR.replace("year:Y", &format!("year:{y}")))).filter(|v| !v.is_null()).collect(),
    })
}

/// Adds games to the owner's Steam wishlist or takes them off it, and says which ones Steam accepted.
/// Nothing comes back when the sign-in is over.
pub fn wish(app: &AppHandle, changes: &[(u32, bool)]) -> Result<Option<Vec<u32>>, String> {
    quietly(app, |w| {
        let mut ok = Vec::new();
        for (id, on) in changes {
            if request(w, &change(*id, *on)).is_some_and(|a| done(&a)) {
                ok.push(*id);
            }
            // slowly, like a person would
            std::thread::sleep(Duration::from_millis(400));
        }
        ok
    })
}

/// With `visible`, waits while the owner signs in, and gives up when the window is closed.
/// Without it, answers only if an earlier sign-in still holds.
pub fn read(app: &AppHandle, visible: bool) -> Result<Option<Library>, String> {
    let _one = ONE.lock().unwrap_or_else(|e| e.into_inner());
    // the owner may always try. What the app does out of sight waits
    if !visible && crate::net::wait(&cache(app), HOST) > 0 {
        return Err("Steam asked this PC to wait".into());
    }
    let w = open(app, visible)?;
    let end = Instant::now() + Duration::from_secs(if visible { 600 } else { 30 });
    let mut found = None;
    while Instant::now() < end && app.get_webview_window(WINDOW).is_some() {
        std::thread::sleep(Duration::from_millis(1500));
        if denied(&w) {
            let _ = w.destroy();
            return Err(later(app));
        }
        if signed_in(&w) {
            found = ask(&w);
            if found.is_some() {
                crate::net::answered(&cache(app), HOST);
                break;
            }
        } else if !visible && w.url().is_ok_and(|u| u.path().starts_with("/about")) && Instant::now() + Duration::from_secs(20) < end {
            // the page is there and nobody is signed in
            break;
        }
    }
    let _ = w.destroy();
    Ok(found)
}

/// Forgets the sign-in by removing Steam's cookies.
pub fn forget(app: &AppHandle) -> Result<(), String> {
    let Some(main) = app.get_webview_window("main") else { return Ok(()) };
    for site in [STORE, "https://steamcommunity.com/", "https://login.steampowered.com/"] {
        let url = site.parse().map_err(|_| "bad address")?;
        for c in main.cookies_for_url(url).map_err(|e| e.to_string())? {
            let _ = main.delete_cookie(c);
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_when_steam_accepted_a_change() {
        assert!(done(r#"{"success":true,"wishlistCount":12}"#));
        for no in [r#"{"success":false}"#, "", "<html>", "[]", r#"{"success":8}"#] {
            assert!(!done(no), "{no}");
        }
        assert!(change(620, true).contains("'/api/addtowishlist'") && change(620, false).contains("'/api/removefromwishlist'"));
    }

    #[test]
    fn reads_what_the_store_answers() {
        let l: Library = serde_json::from_str(r#"{"rgWishlist":[620],"rgOwnedApps":[413150,367520],"rgOwnedPackages":[1]}"#).unwrap();
        assert_eq!((l.owned, l.wish), (vec![413150, 367520], vec![620]));
    }
}

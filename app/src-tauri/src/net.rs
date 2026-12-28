//! Public store pages, fetched here because a web page may not read them directly. Every answer is kept on disk.

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;
use std::time::{Duration, SystemTime};

const HOSTS: [&str; 16] = [
    "store.steampowered.com",
    "api.steampowered.com",
    "steamcommunity.com",
    "steamspy.com",
    "store-site-backend-static.ak.epicgames.com",
    "catalog.gamepass.com",
    "displaycatalog.mp.microsoft.com",
    "www.gamerpower.com",
    "open.er-api.com",
    "www.wikidata.org",
    "catalog.gog.com",
    "reco-public.rec.mp.microsoft.com",
    "en.wikipedia.org",
    "www.cheapshark.com",
    "api.stackexchange.com",
    "itch.io",
];

const KEEP: u64 = 45 * 86_400;
const ROOM: u64 = 150 << 20;

#[derive(Serialize)]
pub struct Page {
    pub body: String,
    /// Unix seconds of when it was really fetched.
    pub at: u64,
    /// The internet did not answer, so this is the last copy.
    pub stale: bool,
}

fn secs(t: SystemTime) -> u64 {
    t.duration_since(SystemTime::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

fn allowed(url: &str) -> Result<(), String> {
    let host = host(url);
    HOSTS.contains(&host).then_some(()).ok_or_else(|| format!("{host} is not one of the sources this app uses"))
}

fn builder() -> ureq::AgentBuilder {
    ureq::AgentBuilder::new().try_proxy_from_env(true).user_agent(concat!("Requeue/", env!("CARGO_PKG_VERSION")))
}

/// For the app's own updates: a file takes longer than a page, and GitHub sends it from another address.
pub fn agent() -> ureq::Agent {
    builder().timeout_connect(Duration::from_secs(20)).timeout_read(Duration::from_secs(30)).build()
}

/// For an answer that must come from the address itself.
pub fn direct() -> ureq::Agent {
    builder().timeout(Duration::from_secs(25)).redirects(0).build()
}

/// One for every page, so that the next request to a site uses a connection that is already open.
static PAGES: std::sync::LazyLock<ureq::Agent> = std::sync::LazyLock::new(|| builder().timeout(Duration::from_secs(25)).redirects(0).max_idle_connections_per_host(6).build());

/// Steam refuses a PC that asks too much, first a page and then its whole store, also in the owner's sign-in window.
/// Asking again keeps that going, so nothing is asked until the wait is over. Each refusal in a row waits longer.
/// Kept in a file, because closing Requeue does not make Steam forget.
static WAITS: Mutex<Option<HashMap<String, (u64, u32)>>> = Mutex::new(None);
const WAITING: &str = "waits";

fn host(url: &str) -> &str {
    url.strip_prefix("https://").and_then(|u| u.split(['/', '?', '#']).next()).unwrap_or("")
}

fn waits<T>(cache: &Path, f: impl FnOnce(&mut HashMap<String, (u64, u32)>) -> T) -> T {
    let mut w = WAITS.lock().unwrap_or_else(|e| e.into_inner());
    f(w.get_or_insert_with(|| std::fs::read_to_string(cache.join(WAITING)).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()))
}

/// Minutes until this place may be asked again, or 0.
pub fn wait(cache: &Path, host: &str) -> u64 {
    let now = secs(SystemTime::now());
    // a clock that was set back must not make the wait longer than it ever is
    waits(cache, |w| w.get(host).map_or(0, |x| x.0.saturating_sub(now).min(3600).div_ceil(60)))
}

pub fn refused(cache: &Path, host: &str) {
    let now = secs(SystemTime::now());
    waits(cache, |w| {
        let x = w.entry(host.into()).or_default();
        // several pages refused at once are one refusal
        if x.0 <= now || x.0 > now + 3600 {
            *x = (now + (300 << x.1.min(4)).min(3600), x.1 + 1);
            let _ = std::fs::create_dir_all(cache);
            let _ = std::fs::write(cache.join(WAITING), serde_json::to_string(w).unwrap_or_default());
        }
    });
}

pub fn answered(cache: &Path, host: &str) {
    waits(cache, |w| {
        if w.remove(host).is_some() {
            let _ = std::fs::write(cache.join(WAITING), serde_json::to_string(w).unwrap_or_default());
        }
    });
}

fn is_refusal(host: &str, status: u16) -> bool {
    match host {
        "store.steampowered.com" => status == 403 || status == 429,
        "api.steampowered.com" | "steamcommunity.com" => status == 429,
        // it checks for robots, and asking again does not help
        "itch.io" => status == 403 || status == 429,
        _ => false,
    }
}

/// Why itch.io did not answer, for the report: it is the one source that may turn a program away.
static ITCH: Mutex<Option<String>> = Mutex::new(None);

pub fn itch_wrong() -> Option<String> {
    ITCH.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

/// Follows a page that moved, but only to another source on the list.
fn fetch(cache: &Path, agent: &ureq::Agent, url: &str) -> Result<String, String> {
    let mut at = url.to_string();
    for _ in 0..4 {
        allowed(&at)?;
        let on = host(&at).to_string();
        if wait(cache, &on) > 0 {
            return Err(format!("{on} asked this PC to wait"));
        }
        let r = agent.get(&at).call().map_err(|e| {
            if matches!(&e, ureq::Error::Status(n, _) if is_refusal(&on, *n)) {
                refused(cache, &on);
            }
            if on == "itch.io" {
                *ITCH.lock().unwrap_or_else(|e| e.into_inner()) = Some(e.to_string());
            }
            e.to_string()
        })?;
        answered(cache, &on);
        if !(300..400).contains(&r.status()) {
            return r.into_string().map_err(|e| e.to_string());
        }
        let to = r.header("location").unwrap_or_default();
        at = if to.starts_with('/') && !to.starts_with("//") { format!("https://{}{to}", r.get_url()[8..].split('/').next().unwrap_or("")) } else { to.to_string() };
    }
    Err("the page keeps moving".into())
}

/// Lets go of saved pages that nothing asked for in a long time, and of the oldest ones when they take too much room.
pub fn tidy(cache: &Path) {
    let mut a: Vec<_> = std::fs::read_dir(cache).into_iter().flatten().flatten().filter_map(|e| e.metadata().ok().filter(|m| m.is_file()).map(|m| (m.modified().map(secs).unwrap_or(0), m.len(), e.path()))).collect();
    a.sort_by(|x, y| y.0.cmp(&x.0));
    let (now, mut sum) = (secs(SystemTime::now()), 0);
    for (at, size, file) in a {
        sum += size;
        if now.saturating_sub(at) > KEEP || sum > ROOM {
            let _ = std::fs::remove_file(file);
        }
    }
}

pub fn get(cache: &Path, url: &str, max_age: u64) -> Result<Page, String> {
    allowed(url)?;
    let name: String = Sha256::digest(url).iter().take(16).map(|b| format!("{b:02x}")).collect();
    let file = cache.join(name);
    let old = std::fs::read_to_string(&file).ok().map(|body| Page { body, at: file.metadata().and_then(|m| m.modified()).map(secs).unwrap_or(0), stale: false });
    let now = secs(SystemTime::now());
    if let Some(p) = &old {
        if now.saturating_sub(p.at) < max_age {
            return Ok(old.unwrap());
        }
    }
    match fetch(cache, &PAGES, url) {
        Ok(body) => {
            let _ = std::fs::create_dir_all(cache);
            let _ = std::fs::write(&file, &body);
            Ok(Page { body, at: now, stale: false })
        }
        Err(e) => old.map(|p| Page { stale: true, ..p }).ok_or(e),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    #[test]
    fn only_known_hosts() {
        let t = Tmp::new("net");
        for u in ["http://store.steampowered.com/", "https://evil.example/", "https://store.steampowered.com@evil.example/", "file:///etc/passwd"] {
            assert!(get(&t.0, u, 0).is_err(), "{u}");
        }
    }

    #[test]
    fn a_refusal_is_waited_out() {
        let (t, h) = (Tmp::new("waits"), "a.example");
        assert_eq!(wait(&t.0, h), 0);
        refused(&t.0, h);
        refused(&t.0, h);
        assert_eq!(wait(&t.0, h), 5, "two at once are one");
        waits(&t.0, |w| w.get_mut(h).unwrap().0 = 1);
        assert_eq!(wait(&t.0, h), 0);
        refused(&t.0, h);
        assert_eq!(wait(&t.0, h), 10);
        let kept: HashMap<String, (u64, u32)> = serde_json::from_str(&std::fs::read_to_string(t.0.join(WAITING)).unwrap()).unwrap();
        assert_eq!(kept[h].1, 2);
        waits(&t.0, |w| *w.get_mut(h).unwrap() = (1, 40));
        refused(&t.0, h);
        assert_eq!(wait(&t.0, h), 60, "never longer than an hour");
        answered(&t.0, h);
        assert_eq!(wait(&t.0, h), 0);
        assert!(is_refusal("store.steampowered.com", 403) && !is_refusal("steamcommunity.com", 403) && !is_refusal("store.steampowered.com", 404));
    }

    #[test]
    fn old_pages_go() {
        let t = Tmp::new("tidy");
        let (old, new) = (t.put("old", "a"), t.put("new", "b"));
        std::fs::File::options().write(true).open(&old).unwrap().set_modified(SystemTime::now() - Duration::from_secs(KEEP + 60)).unwrap();
        tidy(&t.0);
        assert!(!old.exists() && new.exists());
    }
}

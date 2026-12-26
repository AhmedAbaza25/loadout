//! Public store pages, fetched here because a web page may not read them directly. Every answer is kept on disk.

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::Path;
use std::time::{Duration, SystemTime};

const HOSTS: [&str; 15] = [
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
    let host = url.strip_prefix("https://").and_then(|u| u.split(['/', '?', '#']).next()).unwrap_or("");
    HOSTS.contains(&host).then_some(()).ok_or_else(|| format!("{host} is not one of the sources this app uses"))
}

fn builder() -> ureq::AgentBuilder {
    ureq::AgentBuilder::new().try_proxy_from_env(true).user_agent(concat!("Loadout/", env!("CARGO_PKG_VERSION")))
}

/// For the app's own updates: a file takes longer than a page, and GitHub sends it from another address.
pub fn agent() -> ureq::Agent {
    builder().timeout_connect(Duration::from_secs(20)).timeout_read(Duration::from_secs(30)).build()
}

/// For an answer that must come from the address itself.
pub fn direct() -> ureq::Agent {
    builder().timeout(Duration::from_secs(25)).redirects(0).build()
}

/// Follows a page that moved, but only to another source on the list.
fn fetch(agent: &ureq::Agent, url: &str) -> Result<String, String> {
    let mut at = url.to_string();
    for _ in 0..4 {
        allowed(&at)?;
        let r = agent.get(&at).call().map_err(|e| e.to_string())?;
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
    let agent = direct();
    match fetch(&agent, url) {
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
    fn old_pages_go() {
        let t = Tmp::new("tidy");
        let (old, new) = (t.put("old", "a"), t.put("new", "b"));
        std::fs::File::options().write(true).open(&old).unwrap().set_modified(SystemTime::now() - Duration::from_secs(KEEP + 60)).unwrap();
        tidy(&t.0);
        assert!(!old.exists() && new.exists());
    }
}

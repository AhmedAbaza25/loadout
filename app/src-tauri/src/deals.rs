//! Prices of the other stores, and the lowest price a game ever had, from IsThereAnyDeal. It needs the owner's own free key.
//! The key is typed once, stays with Windows Credential Manager, and is never given back to the page.

use crate::net;
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::Path;

const API: &str = "https://api.isthereanydeal.com";
/// Steam, GOG, Microsoft and Epic, by the numbers that IsThereAnyDeal gives them.
const SHOPS: [(u64, &str); 4] = [(61, "steam"), (35, "gog"), (48, "xbox"), (16, "epic")];

#[derive(Serialize, Debug, PartialEq)]
pub struct Offer {
    pub shop: String,
    pub now: f64,
    pub list: f64,
    pub cut: u64,
    pub money: String,
    pub url: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Deal {
    /// Steam's number, or 0 when the entry came from a list.
    pub app: u32,
    pub title: String,
    pub art: String,
    pub low: Option<(f64, String)>,
    pub offers: Vec<Offer>,
}

fn money(v: &Value) -> Option<(f64, String)> {
    Some((v["amount"].as_f64()?, v["currency"].as_str()?.to_string()))
}

fn web(v: &Value, host: &str) -> String {
    let u = v.as_str().unwrap_or("");
    let at = u.strip_prefix("https://").and_then(|r| r.split(['/', '?', '#']).next()).unwrap_or("");
    if at == host || at.ends_with(&format!(".{host}")) { u.to_string() } else { String::new() }
}

fn offer(d: &Value) -> Option<Offer> {
    let id = d["shop"]["id"].as_u64()?;
    let shop = SHOPS.iter().find(|s| s.0 == id)?.1.to_string();
    let ((now, cur), (list, _)) = (money(&d["price"])?, money(&d["regular"])?);
    Some(Offer { shop, now, list, cut: d["cut"].as_u64().unwrap_or(0), money: cur, url: web(&d["url"], "isthereanydeal.com") })
}

fn read_prices(v: &Value, apps: &HashMap<String, u32>) -> Vec<Deal> {
    let one = |x: &Value| Some(Deal { app: *apps.get(x["id"].as_str()?)?, title: String::new(), art: String::new(), low: money(&x["historyLow"]["all"]), offers: x["deals"].as_array()?.iter().filter_map(offer).collect() });
    v.as_array().into_iter().flatten().filter_map(one).collect()
}

fn read_list(v: &Value) -> Vec<Deal> {
    let one = |x: &Value| {
        if x["type"].as_str().is_some_and(|t| t != "game") || x["mature"].as_bool() == Some(true) {
            return None;
        }
        Some(Deal { app: 0, title: x["title"].as_str()?.to_string(), art: web(&x["assets"]["boxart"], "isthereanydeal.com"), low: money(&x["deal"]["historyLow"]), offers: vec![offer(&x["deal"])?] })
    };
    v["list"].as_array().into_iter().flatten().filter_map(one).collect()
}

fn call(key: &str, url: &str, body: Option<Value>) -> Result<Value, String> {
    let a = net::direct();
    let r = match body {
        Some(b) => a.post(url).set("ITAD-API-Key", key).send_json(b),
        None => a.get(url).set("ITAD-API-Key", key).call(),
    };
    match r {
        Ok(r) if r.status() < 300 => r.into_json().map_err(|e| e.to_string()),
        Ok(r) => Err(format!("IsThereAnyDeal answered {}", r.status())),
        Err(ureq::Error::Status(401 | 403, _)) => Err("IsThereAnyDeal does not accept this key".into()),
        Err(ureq::Error::Status(429, _)) => Err("IsThereAnyDeal asks to wait a while".into()),
        Err(ureq::Error::Status(n, _)) => Err(format!("IsThereAnyDeal answered {n}")),
        Err(_) => Err("IsThereAnyDeal could not be reached".into()),
    }
}

fn country(c: &str) -> String {
    if c.len() == 2 && c.bytes().all(|b| b.is_ascii_alphabetic()) { c.to_ascii_uppercase() } else { "US".into() }
}

pub fn prices(key: &str, apps: &[u32], cc: &str) -> Result<Vec<Deal>, String> {
    let names: Vec<String> = apps.iter().take(200).map(|a| format!("app/{a}")).collect();
    if names.is_empty() {
        return Ok(vec![]);
    }
    let found = call(key, &format!("{API}/lookup/id/shop/61/v1"), Some(json!(names)))?;
    let ids: HashMap<String, u32> = found.as_object().into_iter().flatten().filter_map(|(k, v)| Some((v.as_str()?.to_string(), k.strip_prefix("app/")?.parse().ok()?))).collect();
    if ids.is_empty() {
        return Ok(vec![]);
    }
    let shops = SHOPS.map(|s| s.0.to_string()).join(",");
    let v = call(key, &format!("{API}/games/prices/v3?country={}&shops={shops}", country(cc)), Some(json!(ids.keys().collect::<Vec<_>>())))?;
    Ok(read_prices(&v, &ids))
}

/// Today's deals of one store.
pub fn list(key: &str, shop: &str, cc: &str) -> Result<Vec<Deal>, String> {
    let id = SHOPS.iter().find(|s| s.1 == shop).ok_or("no such store")?.0;
    Ok(read_list(&call(key, &format!("{API}/deals/v2?country={}&shops={id}&limit=100", country(cc)), None)?))
}

/// A key is kept only after IsThereAnyDeal took it.
pub fn try_key(key: &str) -> Result<(), String> {
    if key.len() < 16 || key.len() > 128 || !key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {
        return Err("This does not look like a key".into());
    }
    call(key, &format!("{API}/deals/v2?country=US&limit=1"), None).map(|_| ())
}

#[cfg(windows)]
mod safe {
    use std::path::Path;
    use windows::core::{w, PWSTR};
    use windows::Win32::Security::Credentials::*;

    const NAME: windows::core::PCWSTR = w!("Loadout/IsThereAnyDeal");

    pub fn get(_: &Path) -> Option<String> {
        let mut p: *mut CREDENTIALW = std::ptr::null_mut();
        // SAFETY: Windows fills `p` with one credential, which is copied and then given back.
        unsafe {
            CredReadW(NAME, CRED_TYPE_GENERIC, None, &mut p).ok()?;
            let c = &*p;
            let b = if c.CredentialBlob.is_null() { vec![] } else { std::slice::from_raw_parts(c.CredentialBlob, c.CredentialBlobSize as usize).to_vec() };
            CredFree(p as *const _);
            String::from_utf8(b).ok().filter(|s| !s.is_empty())
        }
    }

    pub fn set(_: &Path, key: &str) -> Result<(), String> {
        let (mut b, mut name) = (key.as_bytes().to_vec(), "Loadout/IsThereAnyDeal\0".encode_utf16().collect::<Vec<u16>>());
        let c = CREDENTIALW { Type: CRED_TYPE_GENERIC, TargetName: PWSTR(name.as_mut_ptr()), CredentialBlobSize: b.len() as u32, CredentialBlob: b.as_mut_ptr(), Persist: CRED_PERSIST_LOCAL_MACHINE, ..Default::default() };
        // SAFETY: every pointer in `c` lives until the call returns.
        unsafe { CredWriteW(&c, 0) }.map_err(|e| e.message())
    }

    pub fn forget(_: &Path) {
        // SAFETY: only names the entry that `set` made.
        let _ = unsafe { CredDeleteW(NAME, CRED_TYPE_GENERIC, None) };
    }
}

/// Linux has no safe that is always there, so the file can be read by the owner's user alone.
#[cfg(not(windows))]
mod safe {
    use std::io::Write;
    use std::path::Path;

    pub fn get(dir: &Path) -> Option<String> {
        std::fs::read_to_string(dir.join("itad.key")).ok().filter(|s| !s.is_empty())
    }

    pub fn set(dir: &Path, key: &str) -> Result<(), String> {
        use std::os::unix::fs::OpenOptionsExt;
        forget(dir);
        let mut f = std::fs::OpenOptions::new().write(true).create_new(true).mode(0o600).open(dir.join("itad.key")).map_err(|e| e.to_string())?;
        f.write_all(key.as_bytes()).map_err(|e| e.to_string())
    }

    pub fn forget(dir: &Path) {
        let _ = std::fs::remove_file(dir.join("itad.key"));
    }
}

pub fn key(dir: &Path) -> Option<String> {
    safe::get(dir)
}

/// `None` only asks if there is a key, an empty text forgets it, and anything else is tried and kept.
pub fn keep(dir: &Path, new: Option<&str>) -> Result<bool, String> {
    match new.map(str::trim) {
        None => Ok(safe::get(dir).is_some()),
        Some("") => {
            safe::forget(dir);
            Ok(false)
        }
        Some(k) => {
            try_key(k)?;
            safe::set(dir, k)?;
            Ok(true)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_answers() {
        let price = |a: f64| json!({"amount": a, "amountInt": (a * 100.) as u64, "currency": "USD"});
        let deal = |id: u64, now: f64, url: &str| json!({"shop": {"id": id, "name": "x"}, "price": price(now), "regular": price(20.), "cut": 50, "url": url});
        let v = json!([{"id": "a", "historyLow": {"all": price(4.99)}, "deals": [deal(16, 10., "https://next.isthereanydeal.com/link/1/"), deal(35, 9., "https://evil.example/"), deal(2, 1., "")]}, {"id": "other", "deals": []}]);
        let d = read_prices(&v, &HashMap::from([("a".to_string(), 220)]));
        assert_eq!(d.len(), 1);
        assert_eq!((d[0].app, d[0].low.as_ref().unwrap().0, d[0].offers.len()), (220, 4.99, 2));
        assert_eq!((d[0].offers[0].shop.as_str(), d[0].offers[0].url.is_empty(), d[0].offers[1].url.is_empty()), ("epic", false, true));
        let l = read_list(&json!({"list": [{"title": "Game", "type": "game", "assets": {"boxart": "https://assets.isthereanydeal.com/x.jpg"}, "deal": deal(16, 5., "")}, {"title": "Extra", "type": "dlc", "deal": deal(16, 5., "")}]}));
        assert_eq!((l.len(), l[0].title.as_str(), l[0].art.is_empty()), (1, "Game", false));
    }

    #[test]
    fn a_wrong_key_never_leaves() {
        assert!(try_key("short").is_err());
        assert!(try_key("has spaces and \r\n lines in it").is_err());
    }

    #[test]
    #[cfg(not(windows))]
    fn the_key_is_for_this_user_only() {
        use std::os::unix::fs::PermissionsExt;
        let t = crate::found::tests::Tmp::new("deals");
        std::fs::create_dir_all(&t.0).unwrap();
        safe::set(&t.0, "abc").unwrap();
        assert_eq!(key(&t.0).as_deref(), Some("abc"));
        assert_eq!(std::fs::metadata(t.0.join("itad.key")).unwrap().permissions().mode() & 0o777, 0o600);
        assert_eq!(keep(&t.0, Some("")), Ok(false));
        assert_eq!(key(&t.0), None);
    }
}

//! New versions of Loadout, from the one place where the owner puts them.
//! `latest.json` there names the newest version, its file and the file's signature. A file runs only when it was signed
//! with the owner's private key, which is not in this repository. The public half below can check a file and not make one.

use minisign_verify::{PublicKey, Signature};
use semver::Version;
use serde::{Deserialize, Serialize};
use std::io::Read;
use std::path::{Path, PathBuf};

const HOME: &str = "https://github.com/AhmedAbaza25/loadout-releases/";
const FEED: &str = "https://raw.githubusercontent.com/AhmedAbaza25/loadout-releases/main/latest.json";
const KEY: &str = include_str!("../update.pub");
const MOST: u64 = 300 << 20;

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct Release {
    pub version: String,
    #[serde(default)]
    pub date: String,
    /// What is new, one line each.
    #[serde(default)]
    pub notes: Vec<String>,
    #[serde(default, skip_serializing)]
    windows: Option<File>,
    #[serde(default, skip_serializing)]
    linux: Option<File>,
}

#[derive(Debug, Clone, Deserialize)]
struct File {
    url: String,
    signature: String,
}

/// The update that is on the PC, checked and waiting.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Ready {
    pub version: String,
    #[serde(default)]
    pub notes: Vec<String>,
    file: String,
    signature: String,
}

fn http() -> ureq::Agent {
    crate::net::agent()
}

fn newer(v: &str, than: &str) -> bool {
    matches!((Version::parse(v), Version::parse(than)), (Ok(a), Ok(b)) if a > b)
}

impl Release {
    fn file(&self) -> Option<&File> {
        if cfg!(windows) { self.windows.as_ref() } else { self.linux.as_ref() }
    }
}

/// The newest version, when it is newer than this one.
pub fn look() -> Result<Option<Release>, String> {
    if crate::packaged::on() {
        return Ok(None);
    }
    let r = http().get(FEED).call().map_err(|e| match e {
        ureq::Error::Status(404, _) => "none".to_string(),
        e => e.to_string(),
    })?;
    let mut s = String::new();
    r.into_reader().take(1 << 20).read_to_string(&mut s).map_err(|e| e.to_string())?;
    let r: Release = serde_json::from_str(&s).map_err(|e| e.to_string())?;
    Ok(newer(&r.version, env!("CARGO_PKG_VERSION")).then_some(r))
}

/// The keys in a file, one a line. There are two only while the owner moves from one key to the next:
/// a version signed with the old one brings the new one along.
fn keys(file: &str) -> impl Iterator<Item = PublicKey> + '_ {
    file.lines().filter_map(|l| PublicKey::from_base64(l.trim()).ok())
}

/// True for a file signed with the owner's key for this very version. The version is part of what is signed,
/// so an old file cannot come back under a new number.
fn genuine(bytes: &[u8], signature: &str, version: &str, key: &str) -> bool {
    let Ok(sig) = Signature::decode(signature) else { return false };
    keys(key).any(|k| k.verify(bytes, &sig, false).is_ok()) && sig.trusted_comment().split_whitespace().any(|w| w.strip_prefix("version:") == Some(version))
}

fn dir(data: &Path) -> PathBuf {
    data.join("update")
}

/// The update that an earlier look brought, if it is still newer than what runs now.
pub fn ready(data: &Path) -> Option<Ready> {
    if crate::packaged::on() {
        return None;
    }
    let d = dir(data);
    let r: Ready = serde_json::from_str(&std::fs::read_to_string(d.join("ready.json")).ok()?).ok()?;
    if newer(&r.version, env!("CARGO_PKG_VERSION")) && d.join(&r.file).is_file() {
        return Some(r);
    }
    // it is installed by now
    let _ = std::fs::remove_dir_all(d);
    None
}

/// Brings the file, checks it, and leaves it ready.
pub fn get(data: &Path, r: &Release, mut at: impl FnMut(u64, u64)) -> Result<Ready, String> {
    if let Some(r) = ready(data).filter(|x| x.version == r.version) {
        return Ok(r);
    }
    let f = r.file().ok_or("There is no file for this system yet")?;
    Version::parse(&r.version).map_err(|e| e.to_string())?;
    if !f.url.starts_with(HOME) {
        return Err("The update points to another place".into());
    }
    let a = http().get(&f.url).call().map_err(|e| e.to_string())?;
    let all = a.header("content-length").and_then(|n| n.parse().ok()).unwrap_or(0);
    let mut from = a.into_reader().take(MOST);
    let (mut bytes, mut part) = (Vec::new(), vec![0; 256 << 10]);
    loop {
        let n = from.read(&mut part).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        bytes.extend_from_slice(&part[..n]);
        at(bytes.len() as u64, all);
    }
    if !genuine(&bytes, &f.signature, &r.version, KEY) {
        return Err("The file is not signed by Loadout, so it was thrown away".into());
    }
    let d = dir(data);
    let _ = std::fs::remove_dir_all(&d);
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    let name = if cfg!(windows) { format!("Loadout-{}-setup.exe", r.version) } else { format!("Loadout-{}.AppImage", r.version) };
    std::fs::write(d.join(&name), &bytes).map_err(|e| e.to_string())?;
    let out = Ready { version: r.version.clone(), notes: r.notes.clone(), file: name, signature: f.signature.clone() };
    std::fs::write(d.join("ready.json"), serde_json::to_string(&out).unwrap_or_default()).map_err(|e| e.to_string())?;
    Ok(out)
}

/// Starts the update. The app must close right after. `back` opens the new version when it is in place,
/// `quiet` shows nothing while it works.
pub fn apply(data: &Path, back: bool, quiet: bool) -> Result<(), String> {
    let r = ready(data).ok_or("There is no update to install")?;
    let file = dir(data).join(&r.file);
    let bytes = std::fs::read(&file).map_err(|e| e.to_string())?;
    // checked again, because the file waited on the disk
    if !genuine(&bytes, &r.signature, &r.version, KEY) {
        let _ = std::fs::remove_dir_all(dir(data));
        return Err("The update was changed on the disk, so it was thrown away".into());
    }
    #[cfg(windows)]
    {
        let args = format!("{} /UPDATE{}{}", if quiet { "/S" } else { "/P" }, if back { " /R" } else { "" }, if back && quiet { " /ARGS --hidden" } else { "" });
        crate::start(&file.to_string_lossy(), &args, None)
    }
    #[cfg(not(windows))]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = quiet;
        let me = PathBuf::from(std::env::var_os("APPIMAGE").ok_or("Loadout was installed by your system, so update it there")?);
        let new = me.with_extension("new");
        std::fs::write(&new, &bytes).map_err(|e| e.to_string())?;
        std::fs::set_permissions(&new, std::fs::Permissions::from_mode(0o755)).map_err(|e| e.to_string())?;
        std::fs::rename(&new, &me).map_err(|e| e.to_string())?;
        if back {
            // the new one waits until this one is gone, because only one may run
            std::process::Command::new("sh").args(["-c", "sleep 2; exec \"$0\""]).arg(&me).spawn().map_err(|e| e.to_string())?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // made with a throwaway key, for the words "a new version" as 0.9.0
    const TEST_KEY: &str = include_str!("../tests/update-test.pub");
    const TEST_SIG: &str = include_str!("../tests/update-test.sig");

    #[test]
    fn takes_only_what_the_key_signed() {
        let good = b"a new version";
        assert!(genuine(good, TEST_SIG, "0.9.0", TEST_KEY));
        assert!(!genuine(b"a new versiom", TEST_SIG, "0.9.0", TEST_KEY), "changed file");
        assert!(!genuine(good, TEST_SIG, "0.9.1", TEST_KEY), "an old file under a new number");
        assert!(!genuine(good, TEST_SIG, "0.9.0", KEY), "someone else's key");
        assert!(!genuine(good, "", "0.9.0", TEST_KEY));
        assert!(keys(KEY).next().is_some());
        assert!(genuine(good, TEST_SIG, "0.9.0", &format!("{KEY}\n{TEST_KEY}")), "either key, while moving to a new one");
    }

    #[test]
    fn knows_what_is_newer() {
        assert!(newer("0.10.0", "0.9.9") && !newer("0.3.0", "0.3.0") && !newer("0.2.9", "0.3.0") && !newer("x", "0.1.0"));
    }

    #[test]
    fn a_file_waits_until_it_is_installed() {
        let t = crate::found::tests::Tmp::new("update");
        assert!(ready(&t.0).is_none());
        t.put("update/a.exe", "x");
        t.put("update/ready.json", r#"{"version":"99.0.0","file":"a.exe","signature":""}"#);
        assert_eq!(ready(&t.0).unwrap().version, "99.0.0");
        assert!(apply(&t.0, true, false).is_err(), "not signed");
        assert!(!t.0.join("update").exists());
        t.put("update/a.exe", "x");
        t.put("update/ready.json", r#"{"version":"0.0.1","file":"a.exe","signature":""}"#);
        assert!(ready(&t.0).is_none() && !t.0.join("update").exists());
    }
}

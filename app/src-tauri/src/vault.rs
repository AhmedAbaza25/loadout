//! Where the app keeps what lets it into an account: Windows Credential Manager, which encrypts it for this user of this PC.
//! Never in the library's file, a report or a copy.

#[cfg(windows)]
mod safe {
    use std::path::Path;
    use windows::core::{HSTRING, PWSTR};
    use windows::Win32::Security::Credentials::*;

    fn target(name: &str) -> String {
        format!("Loadout/{name}")
    }

    pub fn get(_: &Path, name: &str) -> Option<String> {
        let mut p: *mut CREDENTIALW = std::ptr::null_mut();
        // SAFETY: Windows fills `p` with one credential, which is copied and then given back.
        unsafe {
            CredReadW(&HSTRING::from(target(name)), CRED_TYPE_GENERIC, None, &mut p).ok()?;
            let c = &*p;
            let b = if c.CredentialBlob.is_null() { vec![] } else { std::slice::from_raw_parts(c.CredentialBlob, c.CredentialBlobSize as usize).to_vec() };
            CredFree(p as *const _);
            String::from_utf8(b).ok().filter(|s| !s.is_empty())
        }
    }

    pub fn set(_: &Path, name: &str, key: &str) -> Result<(), String> {
        let (mut b, mut name) = (key.as_bytes().to_vec(), format!("{}\0", target(name)).encode_utf16().collect::<Vec<u16>>());
        let c = CREDENTIALW { Type: CRED_TYPE_GENERIC, TargetName: PWSTR(name.as_mut_ptr()), CredentialBlobSize: b.len() as u32, CredentialBlob: b.as_mut_ptr(), Persist: CRED_PERSIST_LOCAL_MACHINE, ..Default::default() };
        // SAFETY: every pointer in `c` lives until the call returns.
        unsafe { CredWriteW(&c, 0) }.map_err(|e| e.message())
    }

    pub fn forget(_: &Path, name: &str) {
        // SAFETY: only names an entry that `set` made.
        let _ = unsafe { CredDeleteW(&HSTRING::from(target(name)), CRED_TYPE_GENERIC, None) };
    }
}

/// Linux has no safe that is always there, so the file can be read by the owner's user alone.
#[cfg(not(windows))]
mod safe {
    use std::io::Write;
    use std::path::{Path, PathBuf};

    fn file(dir: &Path, name: &str) -> PathBuf {
        dir.join(if name == "IsThereAnyDeal" { "itad.key".into() } else { format!("{name}.key") })
    }

    pub fn get(dir: &Path, name: &str) -> Option<String> {
        std::fs::read_to_string(file(dir, name)).ok().filter(|s| !s.is_empty())
    }

    pub fn set(dir: &Path, name: &str, key: &str) -> Result<(), String> {
        use std::os::unix::fs::OpenOptionsExt;
        forget(dir, name);
        let mut f = std::fs::OpenOptions::new().write(true).create_new(true).mode(0o600).open(file(dir, name)).map_err(|e| e.to_string())?;
        f.write_all(key.as_bytes()).map_err(|e| e.to_string())
    }

    pub fn forget(dir: &Path, name: &str) {
        let _ = std::fs::remove_file(file(dir, name));
    }
}

pub use safe::{forget, get, set};

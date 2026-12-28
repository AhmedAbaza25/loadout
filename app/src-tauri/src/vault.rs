//! Where the app keeps what lets it into an account: Windows Credential Manager, or the keyring of a Linux desktop. Both encrypt it for this user of this PC.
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

/// The keyring of the desktop (GNOME Keyring, KWallet, KeePassXC), which encrypts it for this user. A Linux without one keeps nothing:
/// the sign-in works until Requeue closes, because a key is never written as plain text.
#[cfg(not(windows))]
mod safe {
    use secret_service::blocking::{Collection, SecretService};
    use secret_service::{EncryptionType, Error};
    use std::collections::HashMap;
    use std::path::Path;

    fn attributes(name: &str) -> HashMap<&str, &str> {
        HashMap::from([("application", "Requeue"), ("account", name)])
    }

    /// Runs `f` on the keyring that the desktop opens at login, and asks the owner to unlock it when it is closed.
    fn with<T>(f: impl FnOnce(&Collection) -> Result<T, Error>) -> Result<T, Error> {
        let service = SecretService::connect(EncryptionType::Dh)?;
        let ring = service.get_default_collection()?;
        ring.ensure_unlocked().or_else(|_| ring.unlock().map(|_| ()))?;
        f(&ring)
    }

    pub fn get(_: &Path, name: &str) -> Option<String> {
        with(|ring| ring.search_items(attributes(name))?.first().map(|i| i.get_secret()).transpose())
            .ok()
            .flatten()
            .and_then(|b| String::from_utf8(b).ok())
            .filter(|s| !s.is_empty())
    }

    pub fn set(_: &Path, name: &str, key: &str) -> Result<(), String> {
        with(|ring| ring.create_item(&format!("Requeue: {name}"), attributes(name), key.as_bytes(), true, "text/plain").map(|_| ()))
            .map_err(|e| format!("This needs a keyring, such as GNOME Keyring or KWallet, and it did not answer ({e})"))
    }

    pub fn forget(_: &Path, name: &str) {
        let _ = with(|ring| ring.search_items(attributes(name))?.iter().try_for_each(|i| i.delete()));
    }
}

pub use safe::{forget, get, set};

#[cfg(all(test, not(windows)))]
mod tests {
    use super::*;

    /// Needs a keyring: `dbus-run-session -- sh -c 'echo x | gnome-keyring-daemon --unlock --components=secrets; cargo test keyring -- --ignored'`
    #[test]
    #[ignore]
    fn the_keyring_keeps_and_forgets() {
        let nowhere = std::path::Path::new("/nonexistent");
        set(nowhere, "test one", "first").unwrap();
        set(nowhere, "test one", "second").unwrap();
        set(nowhere, "test two", "other").unwrap();
        assert_eq!(get(nowhere, "test one").as_deref(), Some("second"));
        forget(nowhere, "test one");
        assert_eq!((get(nowhere, "test one"), get(nowhere, "test two").as_deref()), (None, Some("other")));
        forget(nowhere, "test two");
    }
}

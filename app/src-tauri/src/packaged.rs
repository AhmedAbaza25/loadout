//! Loadout from the Microsoft Store. The program is the same one, inside a package that Windows and the Store look after:
//! the Store brings new versions, and starting with the computer goes through Windows' own switch for the package.
//! A new file that a packaged program writes into AppData lands in a private place that no game looks into.

use std::path::Path;

#[cfg(windows)]
pub fn on() -> bool {
    use windows::Win32::Foundation::APPMODEL_ERROR_NO_PACKAGE;
    use windows::Win32::Storage::Packaging::Appx::GetCurrentPackageFullName;
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| {
        let mut n = 0;
        unsafe { GetCurrentPackageFullName(&mut n, None) != APPMODEL_ERROR_NO_PACKAGE }
    })
}
#[cfg(not(windows))]
pub fn on() -> bool {
    false
}

/// The switch of `windows.startupTask` in the package's manifest. Windows keeps the owner's no from Task Manager.
#[cfg(windows)]
pub fn at_login(on: Option<bool>) -> Result<bool, String> {
    use windows::ApplicationModel::{StartupTask, StartupTaskState as S};
    let say = |e: windows::core::Error| e.message();
    let t = StartupTask::GetAsync(&"LoadoutStartup".into()).and_then(|a| a.join()).map_err(say)?;
    let lit = |s: S| s == S::Enabled || s == S::EnabledByPolicy;
    match on {
        Some(true) => {
            let now = t.RequestEnableAsync().and_then(|a| a.join()).map_err(say)?;
            if lit(now) { Ok(true) } else { Err("Windows has this switched off. Turn Loadout on in Task Manager, Startup apps".into()) }
        }
        Some(false) => t.Disable().map(|_| false).map_err(say),
        None => t.State().map(lit).map_err(say),
    }
}

/// True when the package opened because the computer started. The manifest cannot pass `--hidden`.
#[cfg(windows)]
pub fn by_login() -> bool {
    use windows::ApplicationModel::{Activation::ActivationKind, AppInstance};
    on() && AppInstance::GetActivatedEventArgs().and_then(|a| a.Kind()).is_ok_and(|k| k == ActivationKind::StartupTask)
}
#[cfg(not(windows))]
pub fn by_login() -> bool {
    false
}

/// A file that would land in the package's private place, where the game does not see it.
pub fn hidden(to: &Path) -> bool {
    on() && astray(to, &["APPDATA", "LOCALAPPDATA"].map(|k| std::env::var(k).unwrap_or_default()))
}
fn astray(to: &Path, data: &[String]) -> bool {
    let low = |p: &str| p.replace('/', "\\").to_lowercase();
    let at = low(&to.to_string_lossy());
    !to.is_file() && data.iter().filter(|d| !d.is_empty()).any(|d| at.starts_with(&format!("{}\\", low(d).trim_end_matches('\\'))))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_new_file_in_appdata_goes_astray() {
        let data = ["C:\\Users\\Me\\AppData\\Roaming".to_string(), String::new()];
        assert!(astray(Path::new("c:/users/me/appdata/roaming/Game/save.dat"), &data));
        assert!(!astray(Path::new("C:\\Users\\Me\\AppData\\RoamingToo\\save.dat"), &data));
        assert!(!astray(Path::new("C:\\Users\\Me\\Documents\\save.dat"), &data));
        assert!(!on(), "a test is not a package");
    }
}

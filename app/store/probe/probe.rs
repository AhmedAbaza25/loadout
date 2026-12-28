//! Asks Windows where a packaged program's files really go. Only for the test in store.yml.
use std::{env, fs, path::PathBuf, process::Command};
#[link(name = "shell32")]
extern "system" {
    fn ShellExecuteW(h: isize, v: *const u16, f: *const u16, a: *const u16, d: *const u16, s: i32) -> isize;
}
fn main() {
    let w = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let home = PathBuf::from(env::var("USERPROFILE").unwrap());
    for at in ["AppData\\Roaming", "AppData\\Local", "AppData\\LocalLow", "Documents"] {
        let d = home.join(at).join("ProbeGame");
        let _ = fs::write(d.join("old.txt"), "changed");
        let _ = fs::write(d.join("new.txt"), "new");
        let _ = fs::write(d.join("part.txt"), "x").and_then(|_| fs::rename(d.join("part.txt"), d.join("moved.txt")));
        let _ = Command::new("cmd").args(["/c", "echo x>child.txt"]).current_dir(&d).status();
        unsafe { ShellExecuteW(0, w("open").as_ptr(), w("cmd.exe").as_ptr(), w("/c echo x>shell.txt").as_ptr(), w(&d.to_string_lossy()).as_ptr(), 0) };
    }
    std::thread::sleep(std::time::Duration::from_secs(4));
}

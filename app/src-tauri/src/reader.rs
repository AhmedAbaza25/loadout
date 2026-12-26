//! Guides and help pages open in a window of the app, so reading one does not mean leaving the game's page for a browser.
//! The window is a plain web page: it has no way to reach the app, and it stays on the two sites below.

use std::time::Duration;
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder};

const SITES: [&str; 2] = ["steamcommunity.com", "www.pcgamingwiki.com"];

fn reads(u: &Url) -> bool {
    u.scheme() == "https" && u.host_str().is_some_and(|h| SITES.contains(&h))
}

fn video(u: &Url) -> bool {
    u.scheme() == "https" && u.host_str().is_some_and(|h| ["youtube.com", "youtube-nocookie.com"].iter().any(|s| h.strip_suffix(s).is_some_and(|b| b.is_empty() || b.ends_with('.'))))
}

/// Opens the page. A second one takes the place of the first. A link that leaves the site goes to the browser through `out`.
pub fn open(app: &AppHandle, url: &str, title: &str, out: fn(&str)) -> Result<(), String> {
    let url: Url = url.parse().map_err(|_| "bad address")?;
    if !reads(&url) {
        return Err("this page opens in the browser".into());
    }
    if let Some(w) = app.get_webview_window("reader") {
        let _ = w.destroy();
        std::thread::sleep(Duration::from_millis(200));
    }
    WebviewWindowBuilder::new(app, "reader", WebviewUrl::External(url))
        .title(title.chars().take(90).collect::<String>())
        .inner_size(1080.0, 860.0)
        .min_inner_size(420.0, 400.0)
        .center()
        .on_navigation(move |u| {
            // a frame inside the page, such as a video, has its own address and is left alone
            let stay = reads(u) || u.scheme() == "about" || video(u);
            if !stay && u.scheme() == "https" {
                out(u.as_str());
            }
            stay
        })
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stays_on_its_sites() {
        let ok = |u: &str| reads(&u.parse().unwrap());
        assert!(ok("https://steamcommunity.com/sharedfiles/filedetails/?id=1"));
        assert!(!ok("http://steamcommunity.com/"));
        assert!(!ok("https://steamcommunity.com.example.org/"));
        assert!(!ok("https://example.org/steamcommunity.com"));
        let film = |u: &str| video(&u.parse().unwrap());
        assert!(film("https://www.youtube.com/embed/a") && film("https://youtube.com/"));
        assert!(!film("https://notyoutube.com/") && !film("http://www.youtube.com/") && !film("https://youtube.com.example.org/"));
    }
}

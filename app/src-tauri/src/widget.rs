//! A small window on the desktop with a few games to open. The main window says what is in it and how it looks,
//! and hears what was pressed. Its place on the screen is kept beside the library.

use crate::Core;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::Path;
use std::sync::Mutex;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::{AppHandle, Emitter, LogicalSize, Manager, PhysicalPosition, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

pub const NAME: &str = "widget";

#[derive(Default)]
pub struct Widget {
    shown: Mutex<Value>,
    at: Mutex<Option<Place>>,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
struct Place {
    x: i32,
    y: i32,
}

fn file(data: &Path) -> std::path::PathBuf {
    data.join("widget.json")
}

/// Puts the widget on the desktop, changes what is in it, or takes it away when there is nothing to show.
/// Building a window must not hold the main thread, so this command runs beside it.
#[tauri::command]
pub async fn widget_set(app: AppHandle, show: Option<Value>) -> Result<(), String> {
    let core = app.state::<Core>();
    let Some(show) = show else {
        if let Some(w) = app.get_webview_window(NAME) {
            keep(&app);
            w.destroy().map_err(|e| e.to_string())?;
        }
        return Ok(());
    };
    let top = show["top"] == true;
    *core.widget.shown.lock().unwrap() = show.clone();
    if let Some(w) = app.get_webview_window(NAME) {
        layer(&w, top);
        return w.emit_to(NAME, "widget", show).map_err(|e| e.to_string());
    }
    let w = WebviewWindowBuilder::new(&app, NAME, WebviewUrl::App("widget.html".into()))
        .title("Requeue widget")
        .inner_size(360.0, 140.0)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .skip_taskbar(true)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|e| e.to_string())?;
    layer(&w, top);
    Ok(())
}

#[tauri::command]
pub fn widget_get(core: State<Core>) -> Value {
    core.widget.shown.lock().unwrap().clone()
}

/// The widget measured itself. The first time, this also puts it in its place and shows it.
#[tauri::command(async)]
pub fn widget_size(app: AppHandle, width: f64, height: f64) -> Result<(), String> {
    let Some(w) = app.get_webview_window(NAME) else { return Ok(()) };
    let size = LogicalSize::new(width.clamp(40.0, 4000.0), height.clamp(40.0, 4000.0));
    w.set_size(size).map_err(|e| e.to_string())?;
    if !w.is_visible().unwrap_or(false) {
        // moving the window calls `moved`, which takes the same lock, so none is held here
        let kept = *app.state::<Core>().widget.at.lock().unwrap();
        let kept = kept.or_else(|| crate::data(&app).ok().and_then(|d| serde_json::from_slice(&std::fs::read(file(&d)).ok()?).ok()));
        let screens: Vec<_> = w.available_monitors().unwrap_or_default().iter().map(|m| (m.position().x, m.position().y, m.size().width as i32, m.size().height as i32)).collect();
        let place = kept.filter(|p| on_screen(*p, &screens)).or_else(|| {
            // the first time: the lower right corner, above the taskbar
            let m = w.primary_monitor().ok().flatten()?;
            let (k, s) = (m.scale_factor(), size.to_physical::<i32>(m.scale_factor()));
            Some(Place { x: m.position().x + m.size().width as i32 - s.width - (28.0 * k) as i32, y: m.position().y + m.size().height as i32 - s.height - (84.0 * k) as i32 })
        });
        if let Some(p) = place {
            let _ = w.set_position(PhysicalPosition::new(p.x, p.y));
        }
        w.show().map_err(|e| e.to_string())?;
    }
    // more games make it wider: it moves back onto its screen instead of hanging over the edge
    if let (Ok(at), Ok(Some(m))) = (w.outer_position(), w.current_monitor()) {
        let s = size.to_physical::<i32>(m.scale_factor());
        let (p, z) = (m.position(), m.size());
        let to = inside((at.x, at.y), (s.width, s.height), (p.x, p.y, z.width as i32, z.height as i32));
        if to != (at.x, at.y) {
            let _ = w.set_position(PhysicalPosition::new(to.0, to.1));
        }
    }
    Ok(())
}

/// Puts it at one of nine places of its screen, counted from the top left: 0 to 8. The taskbar stays free.
#[tauri::command(async)]
pub fn widget_place(app: AppHandle, spot: u8) -> Result<(), String> {
    let Some(w) = app.get_webview_window(NAME) else { return Ok(()) };
    let (Ok(s), Ok(Some(m))) = (w.outer_size(), w.current_monitor()) else { return Ok(()) };
    let a = m.work_area();
    let to = spot_at(spot, (s.width as i32, s.height as i32), (a.position.x, a.position.y, a.size.width as i32, a.size.height as i32), (24.0 * m.scale_factor()) as i32);
    w.set_position(PhysicalPosition::new(to.0, to.1)).map_err(|e| e.to_string())
}

fn spot_at(spot: u8, size: (i32, i32), (x, y, w, h): (i32, i32, i32, i32), edge: i32) -> (i32, i32) {
    let line = |n: u8, from: i32, room: i32, len: i32| match n {
        0 => from + edge,
        1 => from + (room - len) / 2,
        _ => from + room - len - edge,
    };
    inside((line(spot % 3, x, w, size.0), line(spot / 3, y, h, size.1)), size, (x, y, w, h))
}

/// The nearest place where all of it is on the screen. One that is larger than the screen starts at its left and top.
fn inside(at: (i32, i32), size: (i32, i32), (x, y, w, h): (i32, i32, i32, i32)) -> (i32, i32) {
    (at.0.min(x + w - size.0).max(x), at.1.min(y + h - size.1).max(y))
}

/// A screen may have been unplugged since. A corner of the widget must stay where the pointer can reach it.
fn on_screen(p: Place, screens: &[(i32, i32, i32, i32)]) -> bool {
    screens.iter().any(|(x, y, w, h)| p.x > x - 40 && p.x < x + w - 40 && p.y > y - 20 && p.y < y + h - 40)
}

/// What was pressed. `drag` moves the widget, and the rest is for the main window.
#[tauri::command(async)]
pub fn widget_do(app: AppHandle, what: String, id: String) -> Result<(), String> {
    match what.as_str() {
        "drag" => app.get_webview_window(NAME).map_or(Ok(()), |w| w.start_dragging()).map_err(|e| e.to_string()),
        "play" => app.emit_to("main", "widget-play", id).map_err(|e| e.to_string()),
        "open" => {
            crate::show(&app);
            app.emit_to("main", "widget-open", id).map_err(|e| e.to_string())
        }
        "menu" => menu(&app, &id).map_err(|e| e.to_string()),
        "pick" => {
            crate::show(&app);
            app.emit_to("main", "widget-do", ("pick", "")).map_err(|e| e.to_string())
        }
        _ => Ok(()),
    }
}

/// The right click. Windows draws the menu, because a page cannot draw outside its own small window.
fn menu(app: &AppHandle, id: &str) -> tauri::Result<()> {
    let Some(w) = app.get_webview_window(NAME) else { return Ok(()) };
    let mine = app.state::<Core>().widget.shown.lock().unwrap()["pick"] == true;
    let item = |what: &str, text: &str| MenuItem::with_id(app, format!("w:{what}:{id}"), text, true, None::<&str>);
    let m = Menu::new(app)?;
    if !id.is_empty() {
        m.append(&item("play", "Play")?)?;
        m.append(&item("page", "Open its page")?)?;
        m.append(&item("folder", "Open its folder")?)?;
        if mine {
            m.append(&item("out", "Take it out of the widget")?)?;
        }
        m.append(&PredefinedMenuItem::separator(app)?)?;
    }
    m.append(&item("set", "Widget settings")?)?;
    m.append(&item("hide", "Hide the widget")?)?;
    w.popup_menu(&m)
}

/// A line of that menu was chosen. True when it was one of the widget's.
pub fn chosen(app: &AppHandle, line: &str) -> bool {
    let Some((what, id)) = line.strip_prefix("w:").and_then(|l| l.split_once(':')) else { return false };
    if matches!(what, "page" | "set") {
        crate::show(app);
    }
    let _ = app.emit_to("main", "widget-do", (what, id));
    true
}

pub fn moved(app: &AppHandle, x: i32, y: i32) {
    // a minimized window says it is far away
    if x > -30_000 {
        *app.state::<Core>().widget.at.lock().unwrap() = Some(Place { x, y });
    }
}

pub fn keep(app: &AppHandle) {
    let at = *app.state::<Core>().widget.at.lock().unwrap();
    if let (Some(p), Ok(d)) = (at, crate::data(app)) {
        let _ = std::fs::write(file(&d), serde_json::to_vec(&p).unwrap_or_default());
    }
}

/// Over the other windows, or part of the desktop: under every window, and still there after Windows+D.
fn layer(w: &WebviewWindow, top: bool) {
    let _ = w.set_always_on_bottom(!top);
    let _ = w.set_always_on_top(top);
    #[cfg(windows)]
    if let Ok(h) = w.hwnd() {
        use windows::core::w;
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{FindWindowW, GetWindowLongPtrW, SetWindowLongPtrW, GWLP_HWNDPARENT, GWL_EXSTYLE, WS_EX_APPWINDOW, WS_EX_TOOLWINDOW};
        let h = HWND(h.0);
        unsafe {
            // not in Alt+Tab
            let style = GetWindowLongPtrW(h, GWL_EXSTYLE);
            SetWindowLongPtrW(h, GWL_EXSTYLE, style & !(WS_EX_APPWINDOW.0 as isize) | WS_EX_TOOLWINDOW.0 as isize);
            // a window that belongs to the desktop stays when the desktop is shown
            let desktop = FindWindowW(w!("Progman"), None).map(|d| d.0 as isize).unwrap_or(0);
            SetWindowLongPtrW(h, GWLP_HWNDPARENT, if top { 0 } else { desktop });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn grows_into_the_screen() {
        let screen = (1920, 0, 1280, 1024);
        assert_eq!(inside((3000, 900), (500, 160), screen), (2700, 864));
        assert_eq!(inside((2000, 100), (500, 160), screen), (2000, 100));
        assert_eq!(inside((2000, 100), (1500, 160), screen), (1920, 100));
    }

    #[test]
    fn nine_places() {
        let screen = (0, 0, 1920, 1040);
        assert_eq!(spot_at(0, (400, 140), screen, 24), (24, 24));
        assert_eq!(spot_at(4, (400, 140), screen, 24), (760, 450));
        assert_eq!(spot_at(8, (400, 140), screen, 24), (1496, 876));
        assert_eq!(spot_at(8, (2400, 140), screen, 24).0, 0);
    }

    #[test]
    fn stays_where_it_can_be_seen() {
        let two = [(0, 0, 1920, 1080), (1920, 0, 1280, 1024)];
        assert!(on_screen(Place { x: 2000, y: 10 }, &two) && on_screen(Place { x: -10, y: 0 }, &two));
        assert!(!on_screen(Place { x: 2000, y: 10 }, &two[..1]) && !on_screen(Place { x: 10, y: 5000 }, &two));
    }
}

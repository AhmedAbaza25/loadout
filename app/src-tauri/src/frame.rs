//! The app draws its own window buttons, inside its header, so Windows' title bar is gone.
//! On Windows the maximize button is covered by an invisible window that says "I am a maximize button": that is how
//! Windows 11 knows where to open its snap layouts. It paints nothing, and tells the page when the pointer is on it.

use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

/// A window for a store's own sign-in page. One the owner sees belongs to Requeue's window: it opens over its middle and stays above it,
/// so it is never lost behind. A page may open the small window of Google, Apple or another account to sign in with.
pub fn sign_in(app: &AppHandle, label: &str, title: &str, url: &str, visible: bool) -> Result<WebviewWindow, String> {
    let main = app.get_webview_window("main").filter(|m| visible && m.is_visible().unwrap_or(false) && !m.is_minimized().unwrap_or(true));
    let mut b = WebviewWindowBuilder::new(app, label, WebviewUrl::External(url.parse().map_err(|_| "bad address")?))
        .title(title)
        .inner_size(960.0, 780.0)
        .center()
        .visible(visible)
        .skip_taskbar(!visible)
        .focused(visible)
        .on_new_window(|to, _| if to.scheme() == "https" || to.as_str() == "about:blank" { NewWindowResponse::Allow } else { NewWindowResponse::Deny });
    if let Some(m) = &main {
        b = b.parent(m).map_err(|e| e.to_string())?;
    }
    let w = b.build().map_err(|e| e.to_string())?;
    if let Some((Ok(at), Ok(size), Ok(own))) = main.map(|m| (m.outer_position(), m.outer_size(), w.outer_size())) {
        let middle = |at: i32, size: u32, own: u32| at + (size as i32 - own as i32) / 2;
        // a small Requeue window near the top must not push the title bar off the screen
        let top = w.current_monitor().ok().flatten().map_or(0, |m| m.position().y);
        let _ = w.set_position(PhysicalPosition::new(middle(at.x, size.width, own.width), middle(at.y, size.height, own.height).max(top)));
    }
    Ok(w)
}

/// Not on the main thread: a command that runs there is still inside the web view's own message, and a web view that is
/// told its new size in the middle of that can keep the old one. That left the page small in a maximized window.
#[tauri::command(async)]
pub fn win(app: AppHandle, what: String) -> Result<(), String> {
    let Some(w) = app.get_webview_window("main") else { return Ok(()) };
    match what.as_str() {
        "min" => w.minimize(),
        "max" => turn(&w),
        "close" => w.close(),
        "drag" => w.start_dragging(),
        // TV mode covers the whole screen, taskbar too, and comes to the front again when a game closes
        "full" => w.set_fullscreen(true).and_then(|_| w.set_focus()),
        "unfull" => w.set_fullscreen(false),
        _ => Ok(()),
    }
    .map_err(|e| e.to_string())
}

fn turn(w: &WebviewWindow) -> tauri::Result<()> {
    if w.is_maximized()? { w.unmaximize() } else { w.maximize() }
}

/// Where the page drew its maximize button, in the screen's own pixels: from the right edge, from the top, and its size.
#[tauri::command]
pub fn win_place(app: AppHandle, right: i32, top: i32, width: i32, height: i32) {
    #[cfg(windows)]
    if let Some(w) = app.get_webview_window("main") {
        snap::place(&w, [right, top, width, height].map(|n| n.clamp(0, 10_000)));
    }
    #[cfg(not(windows))]
    let _ = (app, right, top, width, height);
}

/// The page says that it is not as large as its window. It is given its size again, one pixel off first, so it cannot skip it.
#[tauri::command(async)]
pub fn win_fit(app: AppHandle) {
    #[cfg(windows)]
    if let Some(w) = app.get_webview_window("main") {
        fit::again(&w, true);
    }
    #[cfg(not(windows))]
    let _ = app;
}

/// Keeps the page as large as its window, whatever the web view made of the change.
#[cfg(windows)]
mod fit {
    use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
    use std::time::Duration;
    use tauri::{Emitter, WebviewWindow};
    use windows::Win32::Foundation::{HWND, RECT};
    use windows::Win32::UI::WindowsAndMessaging::{GetClientRect, IsIconic, SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER};

    static CHANGES: AtomicU32 = AtomicU32::new(0);
    static BUSY: AtomicBool = AtomicBool::new(false);

    /// The window changed size. One thread waits until it stops changing.
    pub fn changed(w: &WebviewWindow) {
        CHANGES.fetch_add(1, Ordering::SeqCst);
        if BUSY.swap(true, Ordering::SeqCst) {
            return;
        }
        let w = w.clone();
        std::thread::spawn(move || loop {
            let n = CHANGES.load(Ordering::SeqCst);
            std::thread::sleep(Duration::from_millis(40));
            again(&w, false);
            std::thread::sleep(Duration::from_millis(260));
            if CHANGES.load(Ordering::SeqCst) == n {
                BUSY.store(false, Ordering::SeqCst);
                again(&w, false);
                if let Ok(s) = w.inner_size() {
                    let _ = w.emit_to("main", "win-size", (s.width, s.height));
                }
                break;
            }
        });
    }

    pub fn again(w: &WebviewWindow, push: bool) {
        let Ok(parent) = w.hwnd().map(|h| h.0 as isize) else { return };
        let _ = w.with_webview(move |v| unsafe {
            let (parent, c) = (HWND(parent as _), v.controller());
            let mut to = RECT::default();
            if IsIconic(parent).as_bool() || GetClientRect(parent, &mut to).is_err() || to.right < 1 || to.bottom < 1 {
                return;
            }
            let (mut host, mut is, mut has) = (HWND::default(), RECT::default(), RECT::default());
            // the web view sits in a window of its own inside ours
            if c.ParentWindow(&mut host).is_ok() && host != parent && GetClientRect(host, &mut is).is_ok() && is != to {
                let _ = SetWindowPos(host, None, 0, 0, to.right, to.bottom, SWP_NOACTIVATE | SWP_NOZORDER);
            }
            if push {
                let _ = c.SetBounds(RECT { bottom: to.bottom - 1, ..to });
            }
            if push || c.Bounds(&mut has).is_err() || has != to {
                let _ = c.SetBounds(to);
            }
        });
    }
}

#[cfg(windows)]
mod snap {
    use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering};
    use std::sync::Mutex;
    use tauri::{Emitter, WebviewWindow};
    use windows::core::w;
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
    use windows::Win32::Graphics::Gdi::ValidateRect;
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::Input::KeyboardAndMouse::{TrackMouseEvent, TME_LEAVE, TME_NONCLIENT, TRACKMOUSEEVENT};
    use windows::Win32::UI::WindowsAndMessaging::*;

    static COVER: AtomicIsize = AtomicIsize::new(0);
    static INSIDE: AtomicBool = AtomicBool::new(false);
    static PLACE: Mutex<[i32; 4]> = Mutex::new([0; 4]);
    static PAGE: Mutex<Option<WebviewWindow>> = Mutex::new(None);
    const NC_LEAVE: u32 = 0x02A2;

    pub fn place(w: &WebviewWindow, at: [i32; 4]) {
        *PLACE.lock().unwrap() = at;
        let w = w.clone();
        // windows belong to the thread that made them
        let _ = w.clone().run_on_main_thread(move || unsafe {
            let Ok(parent) = w.hwnd() else { return };
            let parent = HWND(parent.0);
            if COVER.load(Ordering::Relaxed) == 0 {
                *PAGE.lock().unwrap() = Some(w);
                let me = GetModuleHandleW(None).map(|m| m.into()).ok();
                let class = WNDCLASSW { lpfnWndProc: Some(answer), hInstance: me.unwrap_or_default(), lpszClassName: w!("RequeueMaximize"), hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(), ..Default::default() };
                RegisterClassW(&class);
                let style = WS_CHILD | WS_VISIBLE | WS_CLIPSIBLINGS;
                let Ok(c) = CreateWindowExW(WINDOW_EX_STYLE(0), w!("RequeueMaximize"), w!(""), style, 0, 0, 0, 0, Some(parent), None, me, None) else { return };
                COVER.store(c.0 as isize, Ordering::Relaxed);
            }
            follow(parent);
        });
    }

    fn follow(parent: HWND) {
        let c = COVER.load(Ordering::Relaxed);
        let [right, top, width, height] = *PLACE.lock().unwrap();
        let mut r = RECT::default();
        unsafe {
            if c != 0 && GetClientRect(parent, &mut r).is_ok() {
                // the top edge stays free for resizing
                let gap = if IsZoomed(parent).as_bool() { 0 } else { GetSystemMetrics(SM_CYFRAME) + 2 };
                let top = top.max(gap);
                let _ = SetWindowPos(HWND(c as _), Some(HWND_TOP), r.right - right - width, top, width, (height - top).max(0), SWP_NOACTIVATE | SWP_NOOWNERZORDER);
            }
        }
    }

    /// The window changed size, so the button moved.
    pub fn moved(w: &WebviewWindow) {
        super::fit::changed(w);
        if COVER.load(Ordering::Relaxed) != 0 {
            if let Ok(h) = w.hwnd() {
                follow(HWND(h.0));
            }
        }
    }

    fn tell(what: &str) {
        if let Some(w) = PAGE.lock().unwrap().as_ref() {
            let _ = w.emit("win", what);
        }
    }

    unsafe extern "system" fn answer(me: HWND, msg: u32, a: WPARAM, b: LPARAM) -> LRESULT {
        match msg {
            WM_NCHITTEST => return LRESULT(HTMAXBUTTON as _),
            WM_NCMOUSEMOVE => {
                if !INSIDE.swap(true, Ordering::Relaxed) {
                    let mut t = TRACKMOUSEEVENT { cbSize: size_of::<TRACKMOUSEEVENT>() as u32, dwFlags: TME_LEAVE | TME_NONCLIENT, hwndTrack: me, dwHoverTime: 0 };
                    let _ = unsafe { TrackMouseEvent(&mut t) };
                    tell("over");
                }
            }
            NC_LEAVE => {
                INSIDE.store(false, Ordering::Relaxed);
                tell("out");
            }
            // Windows would draw its own old button here
            WM_NCLBUTTONDOWN | WM_NCLBUTTONDBLCLK => return LRESULT(0),
            WM_NCLBUTTONUP => {
                if let Some(w) = PAGE.lock().unwrap().clone() {
                    let _ = super::turn(&w);
                }
                return LRESULT(0);
            }
            WM_ERASEBKGND => return LRESULT(1),
            WM_PAINT => {
                let _ = unsafe { ValidateRect(Some(me), None) };
                return LRESULT(0);
            }
            _ => {}
        }
        unsafe { DefWindowProcW(me, msg, a, b) }
    }
}

#[cfg(windows)]
pub use snap::moved;
#[cfg(not(windows))]
pub fn moved(_: &WebviewWindow) {}

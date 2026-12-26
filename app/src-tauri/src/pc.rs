//! The parts of this PC, its drives, and the colour Windows uses.

use serde::Serialize;
use std::path::PathBuf;
use sysinfo::{CpuRefreshKind, Disks, MemoryRefreshKind, RefreshKind, System};

#[derive(Debug, Default, Serialize)]
pub struct Pc {
    pub cpu: String,
    pub gpu: String,
    /// GB of the card's own memory. Zero when it shares the PC's.
    pub vram: u32,
    pub ram: u32,
    pub os: &'static str,
}

pub fn read() -> Pc {
    let s = System::new_with_specifics(RefreshKind::nothing().with_cpu(CpuRefreshKind::nothing()).with_memory(MemoryRefreshKind::nothing().with_ram()));
    let cpu = s.cpus().first().map(|c| c.brand().trim().to_string()).unwrap_or_default();
    let (gpu, vram) = gpu();
    // Windows keeps a little for itself, so the number is rounded up to what is on the box
    let ram = (s.total_memory() as f64 / 1_073_741_824.0 / 2.0).ceil() as u32 * 2;
    Pc { cpu, gpu, vram, ram, os: std::env::consts::OS }
}

#[cfg(windows)]
fn gpu() -> (String, u32) {
    use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE};
    let mut best = (String::new(), 0usize);
    unsafe {
        let Ok(f) = CreateDXGIFactory1::<IDXGIFactory1>() else { return Default::default() };
        let mut i = 0;
        while let Ok(a) = f.EnumAdapters1(i) {
            i += 1;
            let Ok(d) = a.GetDesc1() else { continue };
            if d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 != 0 {
                continue;
            }
            if best.0.is_empty() || d.DedicatedVideoMemory > best.1 {
                best = (String::from_utf16_lossy(&d.Description).trim_end_matches('\0').to_string(), d.DedicatedVideoMemory);
            }
        }
    }
    let gb = (best.1 as f64 / 1_073_741_824.0).round() as u32;
    (best.0, if gb >= 2 { gb } else { 0 })
}

#[cfg(not(windows))]
fn gpu() -> (String, u32) {
    let out = std::process::Command::new("lspci").arg("-mm").output().map(|o| String::from_utf8_lossy(&o.stdout).into_owned()).unwrap_or_default();
    let name = out
        .lines()
        .filter(|l| l.contains("VGA compatible") || l.contains("3D controller"))
        .filter_map(|l| {
            let p: Vec<_> = l.split('"').collect();
            let model = p.get(5)?;
            Some(model.split_once('[').and_then(|(_, r)| r.split_once(']')).map_or(model.to_string(), |x| x.0.to_string()))
        })
        .max_by_key(|n| n.contains("GeForce") || n.contains("Radeon RX"));
    let bytes = (0..4).filter_map(|i| std::fs::read_to_string(format!("/sys/class/drm/card{i}/device/mem_info_vram_total")).ok()?.trim().parse::<u64>().ok()).max().unwrap_or(0);
    (name.unwrap_or_default(), (bytes as f64 / 1_073_741_824.0).round() as u32)
}

/// The refresh rate of a screen, in Hz. `name` is Windows' own name for it, such as `\\\\.\\DISPLAY2`; without one it is the main screen.
#[cfg_attr(not(windows), allow(unused_variables))]
pub fn hertz(name: Option<&str>) -> u32 {
    #[cfg(windows)]
    unsafe {
        use windows::Win32::Graphics::Gdi::{EnumDisplaySettingsW, DEVMODEW, ENUM_CURRENT_SETTINGS};
        let mut m = DEVMODEW { dmSize: std::mem::size_of::<DEVMODEW>() as u16, ..Default::default() };
        let wide: Option<Vec<u16>> = name.map(|n| n.encode_utf16().chain([0]).collect());
        let of = wide.as_ref().map_or(windows::core::PCWSTR::null(), |w| windows::core::PCWSTR(w.as_ptr()));
        if EnumDisplaySettingsW(of, ENUM_CURRENT_SETTINGS, &mut m).as_bool() && m.dmDisplayFrequency > 1 {
            return m.dmDisplayFrequency;
        }
    }
    60
}

/// The accent colour as `#rrggbb`. Windows may take it from the wallpaper; the value is the same either way.
pub fn accent() -> Option<String> {
    #[cfg(windows)]
    {
        use winreg::{enums::HKEY_CURRENT_USER, RegKey};
        let c: u32 = RegKey::predef(HKEY_CURRENT_USER).open_subkey(r"Software\Microsoft\Windows\DWM").ok()?.get_value("AccentColor").ok()?;
        return Some(format!("#{:02x}{:02x}{:02x}", c & 255, c >> 8 & 255, c >> 16 & 255));
    }
    #[cfg(not(windows))]
    None
}

#[derive(Debug, Serialize)]
pub struct Drive {
    /// Stays the same when Windows gives the drive another letter.
    pub id: String,
    pub letter: String,
    pub name: String,
    pub total: u64,
    pub free: u64,
    pub external: bool,
}

pub fn drives() -> Vec<Drive> {
    let mut out: Vec<Drive> = Vec::new();
    for d in Disks::new_with_refreshed_list().list() {
        let mount = d.mount_point().to_string_lossy().to_string();
        let fs = d.file_system().to_string_lossy().to_lowercase();
        if d.total_space() < 1_000_000_000 || ["overlay", "tmpfs", "squashfs", "iso9660", "udf"].contains(&fs.as_str()) {
            continue;
        }
        if cfg!(not(windows)) && ["/boot", "/snap", "/var/lib", "/etc", "/proc", "/sys"].iter().any(|p| mount.starts_with(p)) {
            continue;
        }
        let (serial, usb) = extra(&mount);
        let letter = mount.trim_end_matches(['\\']).to_string();
        let id = serial.unwrap_or_else(|| letter.clone());
        if out.iter().any(|x| x.id == id) {
            continue;
        }
        out.push(Drive {
            id,
            letter: if letter.is_empty() { "/".into() } else { letter },
            // Linux gives the device here (/dev/sda1), which is not a name anyone chose
            name: if cfg!(windows) { d.name().to_string_lossy().to_string() } else { String::new() },
            total: d.total_space(),
            free: d.available_space(),
            external: usb || d.is_removable(),
        });
    }
    out
}

pub fn roots() -> Vec<PathBuf> {
    Disks::new_with_refreshed_list().list().iter().map(|d| d.mount_point().to_path_buf()).collect()
}

/// The drive's serial number, and whether it is connected by USB.
#[cfg(windows)]
fn extra(mount: &str) -> (Option<String>, bool) {
    use windows::core::HSTRING;
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::Storage::FileSystem::*;
    use windows::Win32::System::Ioctl::*;
    use windows::Win32::System::IO::DeviceIoControl;
    unsafe {
        let mut serial = 0u32;
        let ok = GetVolumeInformationW(&HSTRING::from(mount), None, Some(&mut serial), None, None, None).is_ok();
        let dev = HSTRING::from(format!(r"\\.\{}", mount.trim_end_matches('\\')));
        let mut usb = false;
        if let Ok(h) = CreateFileW(&dev, 0, FILE_SHARE_READ | FILE_SHARE_WRITE, None, OPEN_EXISTING, FILE_FLAGS_AND_ATTRIBUTES(0), None) {
            let q = STORAGE_PROPERTY_QUERY { PropertyId: StorageDeviceProperty, QueryType: PropertyStandardQuery, ..Default::default() };
            let mut buf = [0u8; 1024];
            let mut n = 0u32;
            let r = DeviceIoControl(h, IOCTL_STORAGE_QUERY_PROPERTY, Some(&q as *const _ as _), std::mem::size_of_val(&q) as u32, Some(buf.as_mut_ptr() as _), buf.len() as u32, Some(&mut n), None);
            if r.is_ok() && n as usize >= std::mem::size_of::<STORAGE_DEVICE_DESCRIPTOR>() {
                let d = std::ptr::read_unaligned(buf.as_ptr() as *const STORAGE_DEVICE_DESCRIPTOR);
                usb = d.BusType == BusTypeUsb;
            }
            let _ = CloseHandle(h);
        }
        (ok.then(|| format!("{serial:08x}")), usb)
    }
}

#[cfg(not(windows))]
fn extra(mount: &str) -> (Option<String>, bool) {
    (None, mount.starts_with("/media") || mount.starts_with("/run/media"))
}

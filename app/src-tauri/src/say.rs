//! Feedback: a few words that the owner wrote, sent to a form that only the maker of Requeue reads.
//! Nothing goes out without the button, and only what the dialog shows goes.

use serde::Deserialize;

/// The form, and the number of each of its questions: kind, message, app, contact.
/// With no form here, the app shows no button for it.
const FORM: &str = "";
const ASKS: [u64; 4] = [0; 4];
/// More than this is not a note, and a form refuses it.
const LONG: usize = 4000;

#[derive(Deserialize)]
pub struct Said {
    kind: String,
    text: String,
    info: String,
    who: String,
}

pub fn ready() -> bool {
    !FORM.is_empty()
}

fn fields(s: &Said) -> Vec<(String, String)> {
    let cut = |t: &str, n: usize| t.trim().chars().take(n).collect::<String>();
    let all = [cut(&s.kind, 40), cut(&s.text, LONG), cut(&s.info, 200), cut(&s.who, 120)];
    ASKS.iter().zip(all).filter(|(_, t)| !t.is_empty()).map(|(n, t)| (format!("entry.{n}"), t)).collect()
}

#[tauri::command]
pub async fn say(said: Said) -> Result<(), String> {
    if !ready() || said.text.trim().is_empty() {
        return Err("There is nothing to send".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let list = fields(&said);
        let form: Vec<(&str, &str)> = list.iter().map(|(k, v)| (k.as_str(), v.as_str())).collect();
        // a form that takes the answer says 200. One that is closed or asks for an account sends the reader elsewhere
        match crate::net::direct().post(&format!("https://docs.google.com/forms/d/e/{FORM}/formResponse")).send_form(&form) {
            Ok(r) if r.status() == 200 => Ok(()),
            Ok(r) => Err(format!("The form answered {}", r.status())),
            Err(e) => Err(e.to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_what_was_written_goes() {
        let l = fields(&Said { kind: "An idea".into(), text: format!("  {}", "ع".repeat(5000)), info: String::new(), who: " ".into() });
        assert_eq!(l.len(), 2);
        assert_eq!(l[1].1.chars().count(), LONG);
    }
}

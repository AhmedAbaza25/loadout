#![cfg_attr(not(windows), allow(dead_code))]
//! GOG Galaxy's own database on this PC: the games the owner has on GOG, installed or not, with their hours.

use crate::found::Found;
use rusqlite::{Connection, OpenFlags};
use serde_json::Value;
use std::collections::{BTreeMap, HashSet};
use std::path::Path;

/// Opened for reading only. Galaxy may be running, and nothing of it is changed.
pub fn read(db: &Path) -> Vec<Found> {
    let Ok(c) = Connection::open_with_flags(db, OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX) else { return vec![] };
    let _ = c.busy_timeout(std::time::Duration::from_secs(2));
    // Galaxy also lists games of other launchers. Only GOG's own are taken here
    let mut out: BTreeMap<String, Found> = BTreeMap::new();
    let rows = |sql: &str, each: &mut dyn FnMut(&rusqlite::Row) -> rusqlite::Result<()>| {
        if let Ok(mut s) = c.prepare(sql) {
            if let Ok(mut r) = s.query([]) {
                while let Ok(Some(row)) = r.next() {
                    let _ = each(row);
                }
            }
        }
    };
    let mut hidden = HashSet::new();
    rows("SELECT releaseKey FROM ReleaseProperties WHERE isDlc = 1 OR isVisibleInLibrary = 0", &mut |r| {
        hidden.insert(r.get::<_, String>(0)?);
        Ok(())
    });
    rows("SELECT DISTINCT releaseKey FROM LibraryReleases WHERE releaseKey LIKE 'gog\\_%' ESCAPE '\\'", &mut |r| {
        let k: String = r.get(0)?;
        if !hidden.contains(&k) {
            let id = k[4..].to_string();
            out.insert(k, Found { src: "gog", launch: format!("goggalaxy://openGameView/{id}"), id, ..Default::default() });
        }
        Ok(())
    });
    rows("SELECT p.releaseKey, t.type, p.value FROM GamePieces p JOIN GamePieceTypes t ON t.id = p.gamePieceTypeId WHERE t.type IN ('title','originalTitle','originalImages','originalMeta') AND p.releaseKey LIKE 'gog\\_%' ESCAPE '\\'", &mut |r| {
        let (k, kind, v): (String, String, String) = (r.get(0)?, r.get(1)?, r.get(2)?);
        let (Some(g), Ok(v)) = (out.get_mut(&k), serde_json::from_str::<Value>(&v)) else { return Ok(()) };
        let s = |k: &str| v[k].as_str().unwrap_or_default().to_string();
        match kind.as_str() {
            "title" if !s("title").is_empty() => g.name = s("title"),
            "originalTitle" if g.name.is_empty() => g.name = s("title"),
            "originalImages" => {
                let art = |k: &str| s(k).replace(".webp", ".jpg").replace("{formatter}", "").replace("{ext}", "jpg");
                g.cover = Some(art("verticalCover")).filter(|u| u.starts_with("https://")).unwrap_or_default();
                g.hero = Some(art("background")).filter(|u| u.starts_with("https://")).unwrap_or_default();
            }
            "originalMeta" => {
                g.dev = v["developers"][0].as_str().unwrap_or_default().to_string();
                let at = v["releaseDate"].as_i64().unwrap_or(0);
                g.year = if at > 0 { (1970 + at / 31_556_952) as u32 } else { 0 };
            }
            _ => {}
        }
        Ok(())
    });
    rows("SELECT releaseKey, SUM(minutesInGame) FROM GameTimes GROUP BY releaseKey", &mut |r| {
        let k: String = r.get(0)?;
        if let Some(g) = out.get_mut(&k) {
            g.minutes = r.get::<_, i64>(1)?.try_into().ok();
        }
        Ok(())
    });
    rows("SELECT gameReleaseKey, CAST(strftime('%s', MAX(lastPlayedDate)) AS INTEGER) FROM LastPlayedDates GROUP BY gameReleaseKey", &mut |r| {
        let k: String = r.get(0)?;
        if let Some(g) = out.get_mut(&k) {
            g.last = r.get::<_, i64>(1)?.try_into().unwrap_or(0);
        }
        Ok(())
    });
    rows("SELECT gameReleaseKey, apikey, COALESCE(CASE typeof(unlockTime) WHEN 'integer' THEN unlockTime ELSE CAST(strftime('%s', unlockTime) AS INTEGER) END, 0) FROM UserAchievements WHERE isUnlocked = 1", &mut |r| {
        let k: String = r.get(0)?;
        if let Some(g) = out.get_mut(&k) {
            g.unlocked.push((r.get(1)?, r.get::<_, i64>(2)?.try_into().unwrap_or(0)));
        }
        Ok(())
    });
    out.into_values().filter(|g| !g.name.is_empty()).collect()
}

/// The installed games know their folder, Galaxy knows the rest.
pub fn join(installed: Vec<Found>, all: Vec<Found>) -> Vec<Found> {
    let mut out = installed;
    for a in all {
        match out.iter_mut().find(|g| g.id == a.id) {
            Some(g) => {
                g.minutes = a.minutes;
                g.unlocked = a.unlocked;
                g.last = g.last.max(a.last);
                for (to, from) in [(&mut g.cover, a.cover), (&mut g.hero, a.hero), (&mut g.dev, a.dev)] {
                    if to.is_empty() {
                        *to = from;
                    }
                }
                if g.year == 0 {
                    g.year = a.year;
                }
            }
            None => out.push(a),
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::found::tests::Tmp;

    #[test]
    fn reads_the_library_and_the_hours() {
        let t = Tmp::new("galaxy");
        let db = t.0.join("galaxy-2.0.db");
        Connection::open(&db)
            .unwrap()
            .execute_batch(
                r#"CREATE TABLE LibraryReleases(id, userId, releaseKey); CREATE TABLE GamePieceTypes(id, type); CREATE TABLE GamePieces(releaseKey, gamePieceTypeId, userId, value);
                CREATE TABLE GameTimes(userId, releaseKey, minutesInGame); CREATE TABLE LastPlayedDates(userId, gameReleaseKey, lastPlayedDate); CREATE TABLE ReleaseProperties(releaseKey, isDlc, isVisibleInLibrary);
                INSERT INTO LibraryReleases VALUES (1,1,'gog_10'),(2,1,'gog_11'),(3,1,'steam_620'),(4,1,'gog_12');
                INSERT INTO ReleaseProperties VALUES ('gog_11',1,1),('gog_10',0,1);
                INSERT INTO GamePieceTypes VALUES (1,'title'),(2,'originalImages'),(3,'originalMeta');
                INSERT INTO GamePieces VALUES ('gog_10',1,1,'{"title":"The Witcher"}'),('gog_10',2,1,'{"verticalCover":"https://images.gog.com/a_glx_vertical_cover.webp?namespace=gamesdb","background":"file:///x"}'),('gog_10',3,1,'{"developers":["CDPR"],"releaseDate":1193356800}'),('gog_11',1,1,'{"title":"An add-on"}');
                CREATE TABLE UserAchievements(gameReleaseKey, userId, apikey, unlockTime, isUnlocked); INSERT INTO UserAchievements VALUES ('gog_10',1,'WIN','2026-05-01 20:00:00',1),('gog_10',1,'LOSE',NULL,0),('steam_620',1,'X',NULL,1);
                INSERT INTO GameTimes VALUES (1,'gog_10',95); INSERT INTO LastPlayedDates VALUES (1,'gog_10','2026-05-01 20:00:00');"#,
            )
            .unwrap();
        let a = read(&db);
        assert_eq!((a.len(), a[0].name.as_str(), a[0].minutes, a[0].year, a[0].dev.as_str()), (1, "The Witcher", Some(95), 2007, "CDPR"));
        assert!(a[0].cover.contains("vertical_cover.jpg") && a[0].hero.is_empty() && a[0].last == 1_777_665_600);
        assert_eq!(a[0].unlocked, [("WIN".to_string(), 1_777_665_600)]);
        let j = join(vec![Found { id: "10".into(), name: "The Witcher".into(), installed: true, path: "D:\\W".into(), ..Default::default() }], a);
        assert_eq!((j.len(), j[0].minutes, j[0].installed), (1, Some(95), true));
        assert!(read(&t.0.join("none.db")).is_empty());
    }
}

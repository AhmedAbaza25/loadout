//! Valve's two key-value formats: the text one in `.vdf` and `.acf` files, and the binary one in the caches.

use std::collections::HashMap;

#[derive(Debug, Clone, PartialEq)]
pub enum Node {
    Text(String),
    Int(u64),
    Map(Vec<(String, Node)>),
}

impl Node {
    /// Keys are not written with the same capitals everywhere, so they are compared without them.
    pub fn get(&self, key: &str) -> Option<&Node> {
        match self {
            Node::Map(items) => items.iter().find(|(k, _)| k.eq_ignore_ascii_case(key)).map(|(_, v)| v),
            _ => None,
        }
    }
    pub fn path(&self, keys: &[&str]) -> Option<&Node> {
        keys.iter().try_fold(self, |n, k| n.get(k))
    }
    pub fn items(&self) -> &[(String, Node)] {
        match self {
            Node::Map(items) => items,
            _ => &[],
        }
    }
    pub fn text(&self, key: &str) -> String {
        match self.get(key) {
            Some(Node::Text(s)) => s.clone(),
            Some(Node::Int(n)) => n.to_string(),
            _ => String::new(),
        }
    }
    pub fn num(&self, key: &str) -> u64 {
        match self.get(key) {
            Some(Node::Text(s)) => s.trim().parse().unwrap_or(0),
            Some(Node::Int(n)) => *n,
            _ => 0,
        }
    }
}

pub fn parse_text(src: &str) -> Node {
    fn token(b: &[u8], i: &mut usize) -> Option<(u8, String)> {
        loop {
            while *i < b.len() && b[*i].is_ascii_whitespace() {
                *i += 1;
            }
            if b[*i..].starts_with(b"//") {
                while *i < b.len() && b[*i] != b'\n' {
                    *i += 1;
                }
                continue;
            }
            break;
        }
        let c = *b.get(*i)?;
        if c == b'{' || c == b'}' {
            *i += 1;
            return Some((c, String::new()));
        }
        let mut out = Vec::new();
        if c == b'"' {
            *i += 1;
            while *i < b.len() && b[*i] != b'"' {
                if b[*i] == b'\\' && *i + 1 < b.len() {
                    *i += 1;
                    out.push(match b[*i] {
                        b'n' => b'\n',
                        b't' => b'\t',
                        c => c,
                    });
                } else {
                    out.push(b[*i]);
                }
                *i += 1;
            }
            *i = (*i + 1).min(b.len());
        } else {
            while *i < b.len() && !b[*i].is_ascii_whitespace() && !matches!(b[*i], b'{' | b'}' | b'"') {
                out.push(b[*i]);
                *i += 1;
            }
        }
        Some((b'"', String::from_utf8_lossy(&out).into_owned()))
    }
    fn map(b: &[u8], i: &mut usize, depth: usize) -> Node {
        let mut items = Vec::new();
        while let Some((kind, key)) = token(b, i) {
            if kind == b'}' {
                break;
            }
            if kind == b'{' {
                continue;
            }
            match token(b, i) {
                Some((b'{', _)) if depth < 64 => items.push((key, map(b, i, depth + 1))),
                Some((b'"', v)) => items.push((key, Node::Text(v))),
                _ => break,
            }
        }
        Node::Map(items)
    }
    let b = src.trim_start_matches('\u{feff}').as_bytes();
    map(b, &mut 0, 0)
}

/// Reads bytes in order and stops quietly at the end of the file.
pub struct Reader<'a> {
    pub b: &'a [u8],
    pub i: usize,
}

impl<'a> Reader<'a> {
    pub fn new(b: &'a [u8]) -> Self {
        Reader { b, i: 0 }
    }
    pub fn take(&mut self, n: usize) -> Option<&'a [u8]> {
        let s = self.b.get(self.i..self.i.checked_add(n)?)?;
        self.i += n;
        Some(s)
    }
    pub fn u32(&mut self) -> Option<u32> {
        Some(u32::from_le_bytes(self.take(4)?.try_into().ok()?))
    }
    pub fn u64(&mut self) -> Option<u64> {
        Some(u64::from_le_bytes(self.take(8)?.try_into().ok()?))
    }
    pub fn cstr(&mut self) -> Option<String> {
        let n = self.b.get(self.i..)?.iter().position(|c| *c == 0)?;
        let s = String::from_utf8_lossy(&self.b[self.i..self.i + n]).into_owned();
        self.i += n + 1;
        Some(s)
    }
}

/// `keys` is the shared table that newer `appinfo.vdf` files use instead of writing every key out.
pub fn parse_binary(r: &mut Reader, keys: Option<&[String]>) -> Option<Node> {
    fn map(r: &mut Reader, keys: Option<&[String]>, depth: usize) -> Option<Node> {
        let mut items = Vec::new();
        loop {
            let Some(kind) = r.take(1).map(|b| b[0]) else { break };
            if kind == 8 || kind == 11 {
                break;
            }
            let key = match keys {
                Some(t) => t.get(r.u32()? as usize).cloned().unwrap_or_default(),
                None => r.cstr()?,
            };
            let value = match kind {
                0 if depth < 64 => map(r, keys, depth + 1)?,
                1 => Node::Text(r.cstr()?),
                2 | 3 | 4 | 6 => Node::Int(r.u32()? as u64),
                7 | 10 => Node::Int(r.u64()?),
                _ => return None,
            };
            items.push((key, value));
        }
        Some(Node::Map(items))
    }
    map(r, keys, 0)
}

/// The `common` part of every app that Steam knows about on this PC.
pub fn parse_appinfo(b: &[u8], want: &dyn Fn(u32) -> bool) -> HashMap<u32, Node> {
    let mut out = HashMap::new();
    let mut r = Reader::new(b);
    let (Some(magic), Some(_)) = (r.u32(), r.u32()) else { return out };
    let version = magic & 0xff;
    if magic >> 8 != 0x07_5644 || !(0x27..=0x29).contains(&version) {
        return out;
    }
    let mut keys = Vec::new();
    if version == 0x29 {
        let Some(at) = r.u64() else { return out };
        let mut t = Reader { b, i: at as usize };
        let n = t.u32().unwrap_or(0);
        for _ in 0..n {
            match t.cstr() {
                Some(k) => keys.push(k),
                None => break,
            }
        }
    }
    loop {
        let Some(id) = r.u32().filter(|id| *id != 0) else { break };
        let Some(size) = r.u32() else { break };
        let end = r.i + size as usize;
        if want(id) {
            // state, time, token, hash, change number, and from version 0x28 a second hash
            r.i += 4 + 4 + 8 + 20 + 4 + if version >= 0x28 { 20 } else { 0 };
            if let Some(n) = parse_binary(&mut r, (version == 0x29).then_some(&keys[..])) {
                if let Some(c) = n.path(&["appinfo", "common"]) {
                    out.insert(id, c.clone());
                }
            }
        }
        if end <= b.len() { r.i = end } else { break }
    }
    out
}

#[cfg(test)]
pub mod tests {
    use super::*;

    #[test]
    fn text_with_escapes_and_comments() {
        let n = parse_text("// note\n\"LibraryFolders\"\n{\n \"0\" { \"path\" \"D:\\\\Steam Library\" }\n}\n");
        assert_eq!(n.path(&["libraryfolders", "0"]).unwrap().text("path"), "D:\\Steam Library");
    }

    #[test]
    fn broken_text_does_not_panic() {
        for s in ["", "\"a", "{", "}", "\"a\" {", "\"a\" \"b", "\"a\\"] {
            parse_text(s);
        }
    }

    /// Writes the binary format, so the reader can be tried without a real Steam folder.
    pub fn write(n: &Node, out: &mut Vec<u8>, keys: &mut Option<Vec<String>>) {
        for (k, v) in n.items() {
            out.push(match v {
                Node::Map(_) => 0,
                Node::Text(_) => 1,
                Node::Int(_) => 2,
            });
            match keys {
                Some(t) => {
                    let i = t.iter().position(|x| x == k).unwrap_or_else(|| {
                        t.push(k.clone());
                        t.len() - 1
                    });
                    out.extend((i as u32).to_le_bytes());
                }
                None => {
                    out.extend(k.as_bytes());
                    out.push(0);
                }
            }
            match v {
                Node::Map(_) => write(v, out, keys),
                Node::Text(s) => {
                    out.extend(s.as_bytes());
                    out.push(0);
                }
                Node::Int(x) => out.extend((*x as u32).to_le_bytes()),
            }
        }
        out.push(8);
    }

    #[test]
    fn appinfo_with_a_key_table() {
        let doc = parse_text("\"appinfo\" { \"appid\" \"620\" \"common\" { \"name\" \"Portal 2\" \"type\" \"Game\" } }");
        let mut keys = Some(Vec::new());
        let mut body = vec![0u8; 60];
        write(&doc, &mut body, &mut keys);
        let mut b = Vec::new();
        b.extend(0x0756_4429u32.to_le_bytes());
        b.extend(1u32.to_le_bytes());
        b.extend((16 + 8 + body.len() as u64 + 4).to_le_bytes());
        b.extend(620u32.to_le_bytes());
        b.extend((body.len() as u32).to_le_bytes());
        b.extend(&body);
        b.extend(0u32.to_le_bytes());
        let keys = keys.unwrap();
        b.extend((keys.len() as u32).to_le_bytes());
        for k in &keys {
            b.extend(k.as_bytes());
            b.push(0);
        }
        let a = parse_appinfo(&b, &|_| true);
        assert_eq!(a[&620].text("name"), "Portal 2");
        assert!(parse_appinfo(&b[..40], &|_| true).is_empty());
    }
}

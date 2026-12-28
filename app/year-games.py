#!/usr/bin/env python3
"""The best known games of every year, written once into ui/years.json, so that "Games you played before" opens at once.

The app used to ask Wikipedia and Wikidata when a year was opened: up to nine requests in a row, and Wikimedia refused
them ("too many requests"). This asks slowly, one request every few seconds, and only when a new list is wanted.
Run it again when the lists should learn the newest games, and ship the new file with the next version:
    python3 -I year-games.py [cache folder]     (the games and their facts: Wikidata, CC0; the covers: each game's Wikipedia page)
"""
import hashlib, json, pathlib, re, subprocess, sys, time, urllib.parse, datetime

HERE = pathlib.Path(__file__).resolve().parent
CACHE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/year-games'); CACHE.mkdir(parents=True, exist_ok=True)
WIKI, QUERY = 'https://en.wikipedia.org/w/api.php?format=json&action=', 'https://query.wikidata.org/sparql'
FIRST, KEEP = 1978, 48
last = 0.0


def ask(url, form=None):
    """One request, kept in the cache folder. A refusal is waited out, for as long as the site says."""
    global last
    file = CACHE / hashlib.sha256((url + (form or '')).encode()).hexdigest()[:32]
    if file.exists():
        return json.loads(file.read_text())
    for go in range(8):
        time.sleep(max(0, last + 5 - time.time())); last = time.time()
        post = ['-H', 'Accept: application/sparql-results+json', '--data-urlencode', 'query=' + form] if form else []
        r = subprocess.run(['curl', '-s', '-m', '110', '-A', 'Requeue-listmaker/0.3', '-D', str(CACHE / 'head'), '-w', '%{http_code}', '-o', str(CACHE / 'body'), *post, '--', url], capture_output=True, text=True)
        if r.stdout == '200':
            body = (CACHE / 'body').read_text(); file.write_text(body); return json.loads(body)
        wait = re.search(r'(?im)^retry-after:\s*(\d+)', (CACHE / 'head').read_text()) if (CACHE / 'head').exists() else None
        pause = int(wait[1]) + 2 if wait else 60 * (go + 1)
        print('refused', r.stdout, 'waiting', pause, flush=True); time.sleep(pause)
    raise SystemExit('the site kept refusing; run again later, what was read is kept')


def sparql(q):
    return ask(QUERY, q)['results']['bindings']


def value(row, k):
    return row.get(k, {}).get('value', '')


def chunks(l, n):
    for i in range(0, len(l), n):
        yield l[i:i + n]


def kinds(names):
    out = []
    for t in names:
        t = re.sub(r'\s*(video )?game$', '', t, flags=re.I)
        t = re.sub(r'^action-adventure$', 'Adventure', t, flags=re.I); t = re.sub(r'^role-playing$', 'RPG', t, flags=re.I)
        t = re.sub(r'^hack and slash$', 'Action', t, flags=re.I); t = t[:1].upper() + t[1:]
        t = 'Shooter' if re.search('shooter$', t, re.I) else t
        if t and t not in out:
            out.append(t)
    return out[:3]


def main():
    # every video game that has pages in enough languages to be well known, with the year it first came out
    rows = sparql("""SELECT ?g ?links (MIN(YEAR(?d)) AS ?y) (SAMPLE(?s) AS ?steam) (SAMPLE(?t) AS ?title) (SAMPLE(?a) AS ?page) WHERE {
      ?g wdt:P31 wd:Q7889; wikibase:sitelinks ?links. FILTER(?links >= 8)
      ?g wdt:P577 ?d.
      OPTIONAL { ?g wdt:P1733 ?s }
      OPTIONAL { ?g rdfs:label ?t FILTER(LANG(?t)="en") }
      ?art schema:about ?g; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?a.
    } GROUP BY ?g ?links""")
    this, by = datetime.date.today().year, {}
    for r in rows:
        if value(r, 'y') and value(r, 'title'):
            by.setdefault(int(value(r, 'y')), []).append(r)
    lists = {y: sorted(by[y], key=lambda r: (-int(value(r, 'links')), value(r, 'title')))[:KEEP] for y in range(FIRST, this + 1) if y in by}
    games = [r for l in lists.values() for r in l]
    ids = [value(r, 'g').rsplit('/', 1)[1] for r in games]
    # who made each, what kind it is and what critics said
    facts = {}
    for part in chunks(ids, 300):
        some = ' '.join('wd:' + i for i in part)
        for r in sparql("""SELECT ?g (SAMPLE(?dl) AS ?dev) (GROUP_CONCAT(DISTINCT ?kl; separator="|") AS ?kinds) (SAMPLE(?c) AS ?meta) WHERE {
          VALUES ?g { %s }
          OPTIONAL { ?g wdt:P178 ?m. ?m rdfs:label ?dl FILTER(LANG(?dl)="en") }
          OPTIONAL { ?g wdt:P136 ?k. ?k rdfs:label ?kl FILTER(LANG(?kl)="en") }
          OPTIONAL { ?g p:P444 ?st. ?st pq:P447 wd:Q150248; ps:P444 ?c }
        } GROUP BY ?g""" % some):
            facts[value(r, 'g').rsplit('/', 1)[1]] = r
    # the cover of each, from its Wikipedia page. 500 pixels is one of the sizes Wikimedia serves to everyone
    pics = {}
    for part in chunks([value(r, 'page') for r in games], 50):
        r = ask(WIKI + 'query&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=500&pilicense=any&pilimit=50&titles=' + urllib.parse.quote('|'.join(part)))['query']
        to = {x['from']: x['to'] for x in r.get('redirects', [])}
        pic = {p['title']: p.get('thumbnail', {}).get('source', '') for p in r['pages'].values()}
        for t in part:
            pics[t] = pic.get(to.get(t, t), '')
        print('covers', len(pics), 'of', len(games), flush=True)
    site = 'https://upload.wikimedia.org/'
    out = {}
    for y, l in lists.items():
        out[y] = []
        for r in l:
            q, f, page, app, u = value(r, 'g').rsplit('/', 1)[1], None, value(r, 'page'), value(r, 'steam'), pics.get(value(r, 'page'), '')
            f = facts.get(q, {})
            score = re.fullmatch(r'(\d{1,3})(/100)?', value(f, 'meta'))
            out[y].append([value(r, 'title'), app if app.isdigit() else '', u[len(site):].split('?')[0] if u.startswith(site) else '', value(f, 'dev'),
                           kinds([k for k in value(f, 'kinds').split('|') if k]), '' if page == value(r, 'title') else page, min(100, int(score[1])) if score else 0, q])
    (HERE / 'ui' / 'years.js').write_text('/* made by ../year-games.py. Games and facts: Wikidata (CC0). Covers: Wikipedia. */\nwindow.YEARS=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('done', len(out), 'years', sum(map(len, out.values())), 'games')


main()

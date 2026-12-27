/* Signs a new version and lays out the public place it is read from (the `loadout-releases` repository).
     node release.mjs key  <folder>                                  makes the key pair, once
     node release.mjs sign <private key> <file> <version>            prints the signature of a file
     node release.mjs lay  <private key> <setup.exe> <folder> <notes.json> [AppImage]   writes latest.json, the files and a README
     node release.mjs publish <folder>                               pushes what `lay` wrote: the files first, the rest once the release is there
     node release.mjs check <private key>                            says if the app trusts this key
   <private key> is a file, or the word env: then the key is read from LOADOUT_UPDATE_KEY, where the owner keeps it.
   The signature is minisign's (Ed25519 over BLAKE2b), and the version is inside what is signed.
   Each version is also a GitHub release, made by releases-workflow.yml in loadout-releases, so that downloads are counted.
   The private key never goes into a repository or a shared folder. Without it no update can be made for the copies already installed. */
import { execFileSync } from 'node:child_process';
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign as ed } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), REPO = 'AhmedAbaza25/loadout-releases';
/* the app asks for its own copy of the file, so that updates and new downloads are counted apart */
const update = (version, name) => `https://github.com/${REPO}/releases/download/v${version}/${name.replace(/^Loadout(-setup)?\./, 'Loadout-update.')}`;
const raw = pub => pub.export({ format: 'der', type: 'spki' }).subarray(-32), b64 = (...a) => Buffer.concat(a.map(x => Buffer.from(x))).toString('base64');
const idOf = pub => createHash('sha256').update(raw(pub)).digest().subarray(0, 8);

/* a PEM file, or its bare base64 line */
async function read(from) {
  const t = (from === 'env' ? process.env.LOADOUT_UPDATE_KEY || '' : await readFile(from, 'utf8')).trim();
  if (!t) throw new Error('LOADOUT_UPDATE_KEY is empty');
  return t.startsWith('-----') ? createPrivateKey(t) : createPrivateKey({ key: Buffer.from(t, 'base64'), format: 'der', type: 'pkcs8' });
}
const line = pub => b64('Ed', idOf(pub), raw(pub));

function signature(key, bytes, version) {
  const id = idOf(createPublicKey(key)), comment = `version:${version}`;
  const s = ed(null, createHash('blake2b512').update(bytes).digest(), key);
  return `untrusted comment: Loadout\n${b64('ED', id, s)}\ntrusted comment: ${comment}\n${b64(ed(null, Buffer.concat([s, Buffer.from(comment)]), key))}\n`;
}

const [, , what, ...a] = process.argv;
if (what === 'key') {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  await mkdir(a[0], { recursive: true, mode: 0o700 });
  await writeFile(join(a[0], 'loadout-update.key'), privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600, flag: 'wx' });
  await writeFile(join(a[0], 'update.pub'), `untrusted comment: Loadout\n${line(publicKey)}\n`, { flag: 'wx' });
} else if (what === 'sign') {
  process.stdout.write(signature(await read(a[0]), await readFile(a[1]), a[2]));
} else if (what === 'check') {
  const ok = (await readFile(join(here, 'src-tauri/update.pub'), 'utf8')).split('\n').includes(line(createPublicKey(await read(a[0]))));
  console.log(ok ? 'The app trusts this key' : 'The app does not know this key'); if (!ok) process.exit(1);
} else if (what === 'lay') {
  const [key, exe, to, notes, image] = a, from = await read(key), { version } = JSON.parse(await readFile(join(here, 'src-tauri/tauri.conf.json'), 'utf8'));
  const list = JSON.parse(await readFile(notes, 'utf8')), date = new Date().toISOString().slice(0, 10);
  await mkdir(to, { recursive: true });
  const put = async (file, name) => { const b = await readFile(file); await copyFile(file, join(to, name)); return { url: update(version, name), signature: signature(from, b, version), sum: createHash('sha256').update(b).digest('hex') } };
  const windows = await put(exe, 'Loadout-setup.exe'), linux = image ? await put(image, 'Loadout.AppImage') : undefined;
  await writeFile(join(to, 'latest.json'), JSON.stringify({ version, date, notes: list, windows, linux }, null, 1) + '\n');
  const files = Object.fromEntries([['Loadout-setup.exe', windows.sum], ...linux ? [['Loadout.AppImage', linux.sum]] : []]);
  await writeFile(join(to, 'release.json'), JSON.stringify({ version, notes: list, files }, null, 1) + '\n');
  await mkdir(join(to, '.github/workflows'), { recursive: true });
  await copyFile(join(here, 'releases-workflow.yml'), join(to, '.github/workflows/release.yml'));
  const page = join(here, '../docs/readme'), fill = { version, new: list.map(n => `- ${n}`).join('\n'), sum: windows.sum };
  await writeFile(join(to, 'README.md'), (await readFile(join(page, 'releases.md'), 'utf8')).replace(/\{(version|new|sum)\}/g, (_, k) => fill[k]));
  await mkdir(join(to, 'img'), { recursive: true });
  for (const f of await readdir(page)) if (/\.(webp|svg)$/.test(f)) await copyFile(join(page, f), join(to, 'img', f));
} else if (what === 'publish') {
  const [to] = a, git = (...g) => execFileSync('git', ['-C', to, ...g], { encoding: 'utf8' });
  const { version, files } = JSON.parse(await readFile(join(to, 'release.json'), 'utf8'));
  const push = (paths, message) => {
    git('add', '-A', '--', ...paths);
    if (git('diff', '--cached', '--name-only')) git('commit', '-qm', message);
    git('pull', '-q', '--rebase', '--autostash', 'origin', 'main');
    git('push', '-q', 'origin', 'HEAD:main');
  };
  const there = async () => {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/v${version}`, { headers: { 'user-agent': 'Loadout-release' } });
    const has = r.ok ? (await r.json()).assets : [];
    return Object.entries(files).every(([name, sum]) => [name, update(version, name).split('/').pop()].every(n => has.some(x => x.name === n && x.digest === `sha256:${sum}`)));
  };
  /* latest.json names a file of the release, so it is pushed only when that file is there */
  push(['release.json', '.github', ...Object.keys(files)], `Loadout ${version}`);
  let ok = false;
  for (let i = 0; i < 30 && !(ok = await there()); i++) await new Promise(r => setTimeout(r, 10000));
  if (!ok) { console.error(`The release v${version} is not there with these files. latest.json was not pushed: look at the Actions tab of ${REPO}.`); process.exit(1) }
  push(['.'], `Loadout ${version}: the download page and the update feed`);
  console.log(`Loadout ${version} is published`);
} else { console.error('key, sign, check, lay or publish'); process.exit(1) }

/* Signs a new version and lays out the public place it is read from (the `loadout-releases` repository).
     node release.mjs key  <folder>                                  makes the key pair, once
     node release.mjs sign <private key> <file> <version>            prints the signature of a file
     node release.mjs lay  <private key> <setup.exe> <folder> <notes.json> [AppImage]   writes latest.json, the files and a README
     node release.mjs check <private key>                            says if the app trusts this key
   <private key> is a file, or the word env: then the key is read from LOADOUT_UPDATE_KEY, where the owner keeps it.
   The signature is minisign's (Ed25519 over BLAKE2b), and the version is inside what is signed.
   The private key never goes into a repository or a shared folder. Without it no update can be made for the copies already installed. */
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign as ed } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), HOME = 'https://github.com/AhmedAbaza25/loadout-releases/raw/main/';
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
  const put = async (file, name) => { const b = await readFile(file); await copyFile(file, join(to, name)); return { url: HOME + name, signature: signature(from, b, version), sum: createHash('sha256').update(b).digest('hex') } };
  const windows = await put(exe, 'Loadout-setup.exe'), linux = image ? await put(image, 'Loadout.AppImage') : undefined;
  await writeFile(join(to, 'latest.json'), JSON.stringify({ version, date, notes: list, windows, linux }, null, 1) + '\n');
  const page = join(here, '../docs/readme'), fill = { version, new: list.map(n => `- ${n}`).join('\n'), sum: windows.sum };
  await writeFile(join(to, 'README.md'), (await readFile(join(page, 'releases.md'), 'utf8')).replace(/\{(version|new|sum)\}/g, (_, k) => fill[k]));
  await mkdir(join(to, 'img'), { recursive: true });
  for (const f of await readdir(page)) if (/\.(webp|svg)$/.test(f)) await copyFile(join(page, f), join(to, 'img', f));
} else { console.error('key, sign, check or lay'); process.exit(1) }

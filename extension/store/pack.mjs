// Builds the Chrome Web Store upload: extension/store/wilsy-apply-helper-<version>.zip
// Leaves out tests, the README and this store folder, and drops the localhost matches used for local testing.
// Run: node extension/store/pack.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..');
const SKIP = new Set(['tests', 'store', 'README.md']);

export function storeManifest(manifest) {
  const m = structuredClone(manifest);
  m.content_scripts = m.content_scripts.map(c => ({...c, matches: c.matches.filter(x => !/127\.0\.0\.1|localhost/.test(x))}));
  return m;
}

export function storeFiles(dir = root) {
  return fs.readdirSync(dir).filter(name => !SKIP.has(name) && !name.startsWith('.')).sort().map(name => {
    if (fs.statSync(path.join(dir, name)).isDirectory()) throw new Error(`Unexpected folder in extension/: ${name}`);
    const data = name === 'manifest.json'
      ? Buffer.from(JSON.stringify(storeManifest(JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))), null, 2) + '\n')
      : fs.readFileSync(path.join(dir, name));
    return {name, data};
  });
}

/** A plain zip (deflate), enough for the Web Store. */
export function zip(files) {
  const locals = [], centrals = []; let offset = 0;
  for (const {name, data} of files) {
    const body = zlib.deflateRawSync(data), crc = zlib.crc32(data), n = Buffer.from(name);
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(8, 8);
    head.writeUInt16LE(0x21, 12); head.writeUInt32LE(crc, 14); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(n.length, 26);
    const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(8, 10);
    cen.writeUInt16LE(0x21, 14); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(n.length, 28); cen.writeUInt32LE(offset, 42);
    locals.push(head, n, body); centrals.push(cen, n); offset += 30 + n.length + body.length;
  }
  const dirSize = centrals.reduce((s, b) => s + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dirSize, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = storeFiles(), {version} = JSON.parse(files.find(f => f.name === 'manifest.json').data);
  const out = path.join(here, `wilsy-apply-helper-${version}.zip`);
  fs.writeFileSync(out, zip(files));
  console.log(`${out}\n${files.map(f => f.name).join(', ')}`);
}

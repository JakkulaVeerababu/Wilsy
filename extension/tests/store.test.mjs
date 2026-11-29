import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {storeFiles, storeManifest, zip} from '../store/pack.mjs';

const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));

test('the manifest fits the Chrome Web Store limits', () => {
  assert.ok(manifest.name.length <= 45);
  assert.ok(manifest.description.length <= 132, `description is ${manifest.description.length} characters`);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  for (const icon of Object.values(manifest.icons)) assert.ok(fs.existsSync(new URL(`../${icon}`, import.meta.url)), icon);
});

test('the store package leaves out tests, README and local-testing matches', () => {
  const names = storeFiles().map(f => f.name);
  assert.ok(names.includes('manifest.json') && names.includes('auto.js') && names.includes('icon-128.png'));
  assert.ok(!names.some(n => /test|README|store/i.test(n)), names.join());
  const m = storeManifest(manifest);
  assert.deepEqual(m.content_scripts[0].matches, ['https://www.wilsy.in/*', 'https://wilsy.in/*']);
  assert.ok(manifest.content_scripts[0].matches.includes('http://localhost/*'), 'the source manifest is unchanged');
});

test('the zip holds each file intact', () => {
  const data = Buffer.from('hello wilsy'), out = zip([{name: 'a.txt', data}]);
  assert.equal(out.readUInt32LE(0), 0x04034b50);
  const size = out.readUInt32LE(18), nameLen = out.readUInt16LE(26);
  assert.equal(zlib.inflateRawSync(out.subarray(30 + nameLen, 30 + nameLen + size)).toString(), 'hello wilsy');
  assert.equal(out.readUInt32LE(out.length - 22), 0x06054b50);
});

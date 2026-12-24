import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {boardRow, boardDetail, jobPlace, applyHost, BOARD_SIZE} from '../js/home-board.js';
import {paySplit, PAY_MIN, PAY_MAX} from '../js/home-pay.js';
import {takeHome} from '../js/take-home-core.js';

const job = {id: 7, title: 'Engineer <b>', company: 'Acme & Co', location: 'Pune, India; Delhi, India', job_type: 'full_time', work_mode: 'unspecified',
  apply_url: 'https://www.jobs.example.com/7', salary_min: 1200000, salary_max: 1800000, salary_currency: 'INR', salary_period: 'year', is_company_verified: true};
const read = file => fs.readFile(new URL('../' + file, import.meta.url), 'utf8');

test('Jobs board: rows are links that work without scripts, and text is escaped', () => {
  const row = boardRow(job, {active: true});
  assert.match(row, /<a href="\/jobs\?job=7">/);
  assert.match(row, /Engineer &lt;b&gt;/);
  assert.match(row, /Acme &amp; Co/);
  assert.doesNotMatch(row, /<b>'|Engineer <b>/);
  assert.equal(jobPlace(job), 'Pune, India +1');
  assert.equal(applyHost(job), 'jobs.example.com');
  assert.equal(applyHost({apply_url: 'javascript:alert(1)'}), '');
});

test('Jobs board: the panel shows only stated facts, and Apply appears only with a safe link', () => {
  const panel = boardDetail(job, {interactive: true, saved: ['7']});
  assert.match(panel, /<dt>Job type<\/dt><dd>Full time<\/dd>/);
  assert.doesNotMatch(panel, /<dt>Workplace<\/dt>/);
  assert.match(panel, /class="board-apply" href="https:\/\/www\.jobs\.example\.com\/7" target="_blank" rel="noopener noreferrer"/);
  assert.match(panel, /aria-pressed="true" aria-label="Unsave Engineer/);
  assert.match(panel, /Employer verified/);
  const bare = boardDetail({id: 8, title: 'Analyst', company: 'Beta', apply_url: 'http://beta.example'}, {});
  assert.doesNotMatch(bare, /board-apply|board-source|Employer verified/);
  assert.match(bare, /Salary not disclosed/);
  assert.match(bare, /data-save="8"[^>]* hidden>/);
  assert.equal(boardDetail(undefined), '');
});

test('Pay slider: the four parts add up to the CTC and match the full calculator', () => {
  for(let lpa = PAY_MIN; lpa <= PAY_MAX; lpa += .5) {
    const split = paySplit(lpa), sum = split.parts.reduce((total, [, , value]) => total + value, 0);
    assert.ok(Math.abs(sum - split.ctc) <= 1, `${lpa} LPA adds up`);
    assert.ok(split.parts.every(([, , value]) => value >= 0));
    assert.equal(split.monthly, takeHome({ctc: split.ctc}).monthly);
  }
});

test('Homepage: jobs come right after the search, with the slider, real tiles and motion that can be turned off', async () => {
  const home = await read('dist/index.html'), css = await read('css/signature.css'), light = await read('js/hero-light.js');
  assert.ok(home.indexOf('id="home-job-results"') < home.indexOf('class="home-trust-strip"'));
  assert.equal((home.match(/data-board-row=/g) || []).length, BOARD_SIZE);
  assert.match(home, /data-home-pay/);
  assert.equal((home.match(/<circle cx=/g) || []).length >= 127, true, 'one dot per DSA pattern');
  // Decorative layers are hidden from screen readers.
  assert.match(home, /<canvas class="home-hero-light" aria-hidden="true">/);
  // No hero animation hides the words or the search while it runs.
  assert.match(css, /@keyframes sig-rise\{from\{transform:translateY\(var\(--rise,14px\)\)\}\}/);
  for(const m of css.matchAll(/animation:sig-(?:rise|enter|tilt|swap)/g)) assert.ok(css.lastIndexOf('prefers-reduced-motion:no-preference', m.index) > 0);
  assert.match(light, /prefers-reduced-motion: reduce/);
  assert.match(light, /saveData/);
});

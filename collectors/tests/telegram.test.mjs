import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPost, renderPost, createTelegramSender, SECTIONS, PER_SECTION, MAX_LENGTH} from '../telegram.mjs';

const UNTIL = new Date('2026-11-29T04:30:00Z');
const job = (id, hoursAgo, extra = {}) => ({id, title: `Role ${id}`, company: 'Acme', location: 'Bengaluru, Karnataka, India',
  first_seen_at: new Date(UNTIL - hoursAgo * 3600e3).toISOString(), ...extra});
const TOKEN = '123456:TEST-token-not-real-0123456789abcd';

test('the post has only roles found in the last 24 hours, newest first, and skips empty sections', async () => {
  const asked = [];
  const search = async filters => {
    asked.push(filters);
    return asked.length === 1 ? {jobs: [job(1, 30), job(2, 5), job(3, 2), job(3, 2)]} : {jobs: [job(9, 48)]};
  };
  const sections = await buildPost({search, fx: {}, until: UNTIL});
  assert.equal(asked.length, SECTIONS.length);
  assert.ok(asked.every(filters => JSON.stringify(filters).includes('India')));
  assert.equal(sections.length, 1);
  assert.equal(sections[0].title, 'Internships in India');
  assert.deepEqual(sections[0].jobs.map(j => j.id), [3, 2]);
  assert.equal(sections[0].count, 2);
});

test('a section shows at most five roles but counts them all', async () => {
  const many = Array.from({length: 8}, (_, i) => job(i + 1, i + 1));
  const sections = await buildPost({search: async () => ({jobs: many}), fx: {}, until: UNTIL});
  assert.equal(sections[0].jobs.length, PER_SECTION);
  assert.equal(sections[0].count, 8);
});

test('an unexpected search answer stops the post', async () => {
  await assert.rejects(buildPost({search: async () => ({error: 'down'}), fx: {}, until: UNTIL}), /Unexpected search response/);
});

test('the post is Telegram HTML with escaped text, tracked links and a see-all link', () => {
  const sections = [{...SECTIONS[0], count: 2, more: false,
    jobs: [job(1, 1, {title: 'Data <Intern> & Analyst', company: 'A&B "Labs"'}), job(2, 2, {work_mode: 'remote', location: 'India'})]}];
  const text = renderPost(sections, {fx: {}});
  assert.match(text, /^<b>New on WILSY today<\/b>/);
  assert.ok(text.includes('<b>Internships in India</b> · 2 new'));
  assert.ok(text.includes('Data &lt;Intern&gt; &amp; Analyst</a> at A&amp;B &quot;Labs&quot;'));
  assert.ok(text.includes('href="https://www.wilsy.in/jobs/1-'));
  assert.ok(text.includes('?utm_source=telegram&amp;utm_medium=social&amp;utm_campaign=daily_post"'));
  assert.ok(text.includes('Remote · India'));
  assert.ok(text.includes('href="https://www.wilsy.in/jobs?stage=internship&amp;country=India&amp;utm_source=telegram'));
  assert.ok(text.includes('WILSY never asks for money.'));
  assert.ok(!/<(?!\/?(b|a)\b)[^>]*>/.test(text), 'only <b> and <a> tags');
});

test('no new roles means no post', () => {
  assert.equal(renderPost([]), '');
});

test('a long post drops roles from the end of each section until it fits one message', () => {
  const long = n => job(n, 1, {title: `Senior ${'Machine Learning '.repeat(8)}${n}`, company: `Company ${'Name '.repeat(14)}${n}`,
    location: `Bengaluru, Karnataka, India; ${'Hyderabad, Telangana, India; '.repeat(4)}`});
  const sections = SECTIONS.map((s, i) => ({...s, count: 50, more: true, jobs: Array.from({length: PER_SECTION}, (_, j) => long(i * 10 + j + 1))}));
  const text = renderPost(sections, {fx: {}});
  assert.ok(text.length <= MAX_LENGTH, `${text.length} characters`);
  assert.ok(text.includes('50+ new'));
  const shown = (text.match(/<a href="https:\/\/www\.wilsy\.in\/jobs\/\d+-/g) || []).length;
  assert.ok(shown >= SECTIONS.length && shown < SECTIONS.length * PER_SECTION, `${shown} roles shown`);
});

test('the sender checks the token and channel, posts without link previews, and never shows the token', async () => {
  assert.throws(() => createTelegramSender({token: 'not-a-token', chatId: '@wilsyjobs'}), /bot token/);
  assert.throws(() => createTelegramSender({token: TOKEN, chatId: 'wilsyjobs'}), /TELEGRAM_CHAT_ID/);
  const calls = [];
  const send = createTelegramSender({token: TOKEN, chatId: '@wilsyjobs', fetcher: async (url, init) => {
    calls.push({url, init});
    return {ok: true, status: 200, json: async () => ({ok: true, result: {message_id: 42}})};
  }});
  assert.equal(await send('<b>hi</b>'), 42);
  assert.equal(calls[0].url, `https://api.telegram.org/bot${TOKEN}/sendMessage`);
  assert.equal(calls[0].init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].init.body), {chat_id: '@wilsyjobs', text: '<b>hi</b>', parse_mode: 'HTML', link_preview_options: {is_disabled: true}});

  const refused = createTelegramSender({token: TOKEN, chatId: '-1001234567890', fetcher: async () =>
    ({ok: false, status: 403, json: async () => ({ok: false, description: 'Forbidden: bot is not a member of the channel chat'})})});
  await assert.rejects(refused('x'), error => {
    assert.match(error.message, /HTTP 403: Forbidden: bot is not a member/);
    assert.ok(!error.message.includes(TOKEN));
    return true;
  });
});

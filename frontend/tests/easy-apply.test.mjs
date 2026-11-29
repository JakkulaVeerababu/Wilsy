import test from 'node:test';
import assert from 'node:assert/strict';
import {createApplyHandlers, applicationEmail} from '../scripts/apply-handler.mjs';

const pdf = (size = 200) => new File([Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(size)])], 'My CV.pdf', {type: 'application/pdf'});
function form(fields = {}) {
  const f = new FormData();
  const base = {job_id: '42', name: 'Priya Sharma', email: 'priya@example.com', phone: '+91 98765 43210', linkedin: 'https://linkedin.com/in/priya', note: 'Hello <b>team</b>', consent: 'yes', ...fields};
  for (const [k, v] of Object.entries(base)) if (v != null) f.set(k, v);
  if (fields.resume !== null) f.set('resume', fields.resume || pdf());
  return f;
}
function setup({inbox = {email: 'hr@acme.example', title: 'Data Intern', company: 'Acme'}, recent = 0, today = 0, again = false, sendOk = true} = {}) {
  const calls = [], sent = [];
  const query = async (url, text, values) => {
    calls.push(text);
    if (text.includes('apply_inbox(')) return inbox ? [inbox] : [];
    if (text.includes('as recent')) return [{recent, today, again}];
    return [];
  };
  const fetcher = async (url, opts) => { sent.push(JSON.parse(opts.body)); return {ok: sendOk}; };
  const h = createApplyHandlers({env: {JOBS_DATABASE_URL: 'postgres://x', RESEND_API_KEY: 're_test', APPLY_SECRET: 's'}, query, fetcher});
  const post = f => h.apply(new Request('https://www.wilsy.in/api/apply', {method: 'POST', body: f}));
  return {h, calls, sent, post};
}

test('an application is emailed to the inbox with the PDF and logged as hashes only', async () => {
  const {post, sent, calls} = setup();
  const r = await post(form());
  assert.equal(r.status, 200);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].to, ['hr@acme.example']);
  assert.equal(sent[0].reply_to, 'priya@example.com');
  assert.equal(sent[0].attachments[0].filename, 'My CV.pdf');
  assert.match(sent[0].html, /Hello &lt;b&gt;team&lt;\/b&gt;/);
  assert.ok(calls.some(c => c.includes('insert into wilsy_private.apply_log')));
});

test('no inbox, a second application, a flood, a bad file or no consent are refused', async () => {
  assert.equal((await setup({inbox: null}).post(form())).status, 404);
  assert.equal((await setup({again: true}).post(form())).status, 409);
  assert.equal((await setup({recent: 15}).post(form())).status, 429);
  assert.equal((await setup({today: 90}).post(form())).status, 429, 'site-wide daily cap');
  const fake = new File(['not a pdf'], 'cv.pdf', {type: 'application/pdf'});
  assert.equal((await setup().post(form({resume: fake}))).status, 400);
  assert.equal((await setup().post(form({consent: null}))).status, 400);
  assert.equal((await setup().post(form({email: 'nope'}))).status, 400);
  const big = setup(); assert.equal((await big.post(form({resume: pdf(3 * 1024 * 1024)}))).status, 400); assert.equal(big.sent.length, 0);
});

test('a bot filling the hidden field sees success and nothing is sent', async () => {
  const s = setup();
  const r = await s.post(form({website: 'http://spam.example'}));
  assert.equal(r.status, 200);
  assert.equal(s.sent.length, 0);
});

test('a failed send is not logged, so the person can try again', async () => {
  const s = setup({sendOk: false});
  assert.equal((await s.post(form())).status, 502);
  assert.ok(!s.calls.some(c => c.includes('insert into')));
});

test('without the keys Easy Apply stays off', async () => {
  const h = createApplyHandlers({env: {}});
  assert.deepEqual(await (await h.status(new Request('https://www.wilsy.in/api/apply?job=42'))).json(), {easy: false});
  assert.equal((await h.apply(new Request('https://www.wilsy.in/api/apply', {method: 'POST', body: form()}))).status, 503);
});

test('the email text escapes the job title too', () => {
  const m = applicationEmail({jobId: '1', name: 'A B', email: 'a@b.co', phone: '9876543210', linkedin: '', note: ''}, {title: '<script>', company: 'X'}, {filename: 'r.pdf'});
  assert.ok(!m.html.includes('<script>'));
});

test('the email links to the job page’s full address, not a bare number', () => {
  const m = applicationEmail({jobId: '9161932', name: 'A B', email: 'a@b.co', phone: '9876543210', linkedin: '', note: ''},
    {title: 'Software Engineer (UI) - Winter Intern', company: 'Rubrik'}, {filename: 'r.pdf'});
  assert.match(m.text, /https:\/\/www\.wilsy\.in\/jobs\/9161932-software-engineer-ui-winter-intern-rubrik/);
});

test('an address from the job listing: the email says why it reached the employer', () => {
  const a = {jobId: '1', name: 'A B', email: 'a@b.co', phone: '9876543210', linkedin: '', note: ''};
  const listing = applicationEmail(a, {title: 'Analyst', company: 'X', via: 'listing'}, {filename: 'r.pdf'});
  assert.match(listing.text, /listing asks candidates to email their resume/);
  assert.match(listing.html, /listing asks candidates/);
  assert.doesNotMatch(applicationEmail(a, {title: 'Analyst', company: 'X', via: 'inbox'}, {filename: 'r.pdf'}).text, /listing asks/);
});

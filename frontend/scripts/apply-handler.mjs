import crypto from 'node:crypto';
import {jobPath} from '../js/jobs-core.js';

// Easy Apply: GET /api/apply?job=ID says whether a job takes applications on WILSY; POST /api/apply sends one.
// The application goes by email (Resend) to the inbox the employer or partner agreed to, with the applicant's
// PDF attached and their address as reply-to. WILSY keeps no copy: only hashes in wilsy_private.apply_log,
// to refuse a second application to the same job and floods from one address.
// Needs JOBS_DATABASE_URL and RESEND_API_KEY; APPLY_SECRET (any long random string) salts the hashes.

// allPerDay stays under the email service's free 100 emails a day.
export const APPLY_LIMITS = {fileBytes: 3 * 1024 * 1024, perIpPerDay: 15, allPerDay: 90, note: 1500, keepDays: 90};
export const APPLY_FROM = 'WILSY Applications <applications@wilsy.in>';
const RESEND_URL = 'https://api.resend.com/emails';

const json = (status, body, cache = 'no-store') => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache}});
const clean = (value, max = 200) => String(value ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const emailOk = v => typeof v === 'string' && v.length <= 200 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(v);
const phoneOk = v => /^[+\d][\d\s()-]{6,19}$/.test(v);
const linkOk = v => !v || /^https:\/\/[^\s<>"]{3,300}$/i.test(v);
const jobIdOk = v => /^\d{1,15}$/.test(String(v ?? ''));
export const hash = (value, secret) => crypto.createHmac('sha256', secret).update(String(value).toLowerCase().trim()).digest('hex');

let pool;
async function defaultQuery(url, text, values) {
  if (!pool) {
    const {default: pg} = await import('pg');
    pool = new pg.Pool({connectionString: url, ssl: {rejectUnauthorized: false}, max: 1, idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 5000, statement_timeout: 8000, options: '-c idle_session_timeout=20000'});
    pool.on('error', () => { pool = undefined; });
  }
  return (await pool.query(text, values)).rows;
}

/** The checked fields of one application, or {error} with a message to show. Pure, for tests. */
export function readApplication(form) {
  const get = name => clean(form.get(name), name === 'note' ? APPLY_LIMITS.note : 300);
  if (get('website')) return {error: 'spam'}; // a field people never see; bots fill it
  const a = {jobId: get('job_id'), name: get('name'), email: get('email'), phone: get('phone'), linkedin: get('linkedin'), note: get('note')};
  if (!jobIdOk(a.jobId)) return {error: 'That job could not be found.'};
  if (a.name.length < 2) return {error: 'Enter your full name.'};
  if (!emailOk(a.email)) return {error: 'Enter a valid email address.'};
  if (!phoneOk(a.phone)) return {error: 'Enter a phone number with digits only, like +91 98765 43210.'};
  if (!linkOk(a.linkedin)) return {error: 'Profile links must start with https://'};
  if (form.get('consent') !== 'yes') return {error: 'Tick the box to agree that WILSY sends your application to this employer.'};
  return a;
}

/** The PDF as base64, or {error}. Checks the size and the file's own first bytes, not only its name. */
export async function readResume(file) {
  if (!file || typeof file.arrayBuffer !== 'function' || !file.size) return {error: 'Attach your resume as a PDF.'};
  if (file.size > APPLY_LIMITS.fileBytes) return {error: 'Your resume must be under 3 MB.'};
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.subarray(0, 5).toString('latin1') !== '%PDF-') return {error: 'Your resume must be a PDF file.'};
  const base = clean(file.name, 80).replace(/[^\w .-]/g, '').replace(/\.pdf$/i, '') || 'resume';
  return {content: bytes.toString('base64'), filename: `${base}.pdf`};
}

/** The email the employer receives. Everything the applicant typed is escaped. */
export function applicationEmail(a, job, resume, origin = 'https://www.wilsy.in') {
  // The job's full address (/jobs/<id>-<title>-<company>): a bare /jobs/<id> is not a page.
  const jobUrl = origin + jobPath({id: a.jobId, title: job.title, company: job.company});
  const rows = [['Name', a.name], ['Email', a.email], ['Phone', a.phone], ['Profile', a.linkedin]].filter(([, v]) => v);
  const subject = `Application: ${clean(job.title, 120)} (${clean(a.name, 80)}) via WILSY`;
  // A listing address: the employer never signed up with WILSY, so say why this email reached them.
  const why = job.via === 'listing' ? 'Your job listing asks candidates to email their resume to this address, so the applicant sent it through WILSY.' : '';
  const text = [`New application for ${job.title} at ${job.company}, sent with WILSY Easy Apply.`, ...(why ? [why] : []), '',
    ...rows.map(([k, v]) => `${k}: ${v}`), '', a.note ? `Message:\n${a.note}\n` : '', `Resume: attached (${resume.filename}).`,
    `Job: ${jobUrl}`, '', 'Reply to this email to write to the applicant. WILSY keeps no copy of this application.'].join('\n');
  const html = `<p>New application for <strong>${esc(job.title)}</strong> at ${esc(job.company)}, sent with WILSY Easy Apply.</p>
${why ? `<p>${esc(why)}</p>` : ''}
<table cellpadding="4">${rows.map(([k, v]) => `<tr><td><strong>${esc(k)}</strong></td><td>${esc(v)}</td></tr>`).join('')}</table>
${a.note ? `<p><strong>Message</strong></p><p style="white-space:pre-wrap">${esc(a.note)}</p>` : ''}
<p>Resume: attached (${esc(resume.filename)}). <a href="${esc(jobUrl)}">The job on WILSY</a>.</p>
<p style="color:#666">Reply to this email to write to the applicant. WILSY keeps no copy of this application.</p>`;
  return {subject, text, html};
}

export function createApplyHandlers({env = process.env, query = defaultQuery, fetcher = globalThis.fetch, now = () => new Date()} = {}) {
  const url = env.JOBS_DATABASE_URL, key = env.RESEND_API_KEY, secret = env.APPLY_SECRET || env.RESEND_API_KEY || '';
  const on = !!(url && key);
  const inbox = async id => (await query(url, 'select email, title, company, via from wilsy_private.apply_inbox($1::bigint)', [id]))[0] || null;

  async function status(request) {
    const id = new URL(request.url).searchParams.get('job');
    if (!jobIdOk(id)) return json(400, {error: 'job'});
    if (!on) return json(200, {easy: false}, 'public, max-age=60');
    try { const job = await inbox(id); return json(200, job ? {easy: true, via: job.via || 'inbox'} : {easy: false}, 'public, max-age=60, s-maxage=300'); }
    catch { return json(200, {easy: false}, 'no-store'); }
  }

  async function apply(request) {
    if (!on) return json(503, {error: 'Easy Apply is not switched on yet. Use the employer’s own application link.'});
    if (Number(request.headers.get('content-length') || 0) > APPLY_LIMITS.fileBytes + 200000) return json(413, {error: 'Your resume must be under 3 MB.'});
    let form;
    try { form = await request.formData(); } catch { return json(400, {error: 'The form could not be read. Try again.'}); }
    const a = readApplication(form);
    if (a.error === 'spam') return json(200, {ok: true}); // look the same as success to a bot
    if (a.error) return json(400, {error: a.error});
    const resume = await readResume(form.get('resume'));
    if (resume.error) return json(400, {error: resume.error});
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
    const who = hash(a.email, secret), from = hash(ip, secret);
    try {
      const job = await inbox(a.jobId);
      if (!job) return json(404, {error: 'This job no longer takes applications on WILSY. Use the employer’s own link.'});
      const [{recent, again, today = 0}] = await query(url, `select
          (select count(*) from wilsy_private.apply_log where ip_hash = $1 and created_at > now() - interval '1 day')::int as recent,
          (select count(*) from wilsy_private.apply_log where created_at > now() - interval '1 day')::int as today,
          exists(select 1 from wilsy_private.apply_log where job_id = $2::bigint and applicant_hash = $3) as again`, [from, a.jobId, who]);
      if (again) return json(409, {error: 'You have already applied to this job with this email address.'});
      if (recent >= APPLY_LIMITS.perIpPerDay) return json(429, {error: 'Too many applications from this connection today. Try again tomorrow.'});
      if (today >= APPLY_LIMITS.allPerDay) return json(429, {error: 'WILSY has sent all the applications it can today. Try again tomorrow, or use the employer’s own link.'});
      const mail = applicationEmail(a, job, resume);
      const response = await fetcher(RESEND_URL, {method: 'POST', signal: AbortSignal.timeout(15000),
        headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `apply-${a.jobId}-${who.slice(0, 32)}`},
        body: JSON.stringify({from: APPLY_FROM, to: [job.email], reply_to: a.email, subject: mail.subject, text: mail.text, html: mail.html,
          attachments: [{filename: resume.filename, content: resume.content}], tags: [{name: 'category', value: 'easy_apply'}]})});
      if (!response.ok) return json(502, {error: 'The application could not be sent just now. Try again in a few minutes.'});
      await query(url, `with gone as (delete from wilsy_private.apply_log where created_at < now() - interval '${APPLY_LIMITS.keepDays} days')
        insert into wilsy_private.apply_log (job_id, applicant_hash, ip_hash) values ($1::bigint, $2, $3) on conflict do nothing`, [a.jobId, who, from]);
      return json(200, {ok: true, company: job.company, sentAt: now().toISOString()});
    } catch {
      return json(502, {error: 'The application could not be sent just now. Try again in a few minutes.'});
    }
  }
  return {status, apply};
}

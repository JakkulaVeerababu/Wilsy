// Daily WILSY post in a Telegram channel: new internships and fresher jobs in India found in the last 24 hours.
// Idea from JobNavigator (MIT, Telegram alerts) and CareerPulse (digests); no code copied.
//
// It needs a bot made by the WILSY owner with Telegram's @BotFather, added to the channel as an admin:
//   TELEGRAM_BOT_TOKEN  the bot's token (a GitHub secret; never commit it)
//   TELEGRAM_CHAT_ID    the channel, e.g. @wilsyjobs or its numeric id
// Without both it only prints the post. It posts only with WILSY_TELEGRAM_SEND=1.
//   node collectors/telegram.mjs            (prints today's post; reads the public job search)
import fs from 'node:fs/promises';
import {jobPath} from '../frontend/js/jobs-core.js';
import {supabaseConfig} from '../frontend/js/supabase-config.js';
import {site} from '../frontend/js/site-config.js';
import {alertFilters, newJobs, searchJobs, createRest, clean, jobPlace, jobPay} from './alerts.mjs';

export const DAY_MS = 24 * 3600e3;
export const PER_SECTION = 5;
export const MAX_LENGTH = 4096; // Telegram's limit for one message
export const SECTIONS = [
  {title: 'Internships in India', query: 'stage=internship&country=India'},
  {title: 'Fresher jobs in India', query: 'stage=fresher&country=India'},
];
const tracking = 'utm_source=telegram&utm_medium=social&utm_campaign=daily_post';
const link = path => `${site.origin}${path}${path.includes('?') ? '&' : '?'}${tracking}`;
const html = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Today's sections: roles found in the 24 hours before `until`. */
export async function buildPost({search, fx, until = new Date()}) {
  const since = new Date(until.getTime() - DAY_MS), sections = [];
  for(const s of SECTIONS) {
    const result = await search(alertFilters(s.query, fx));
    if(!Array.isArray(result?.jobs)) throw new Error('Unexpected search response');
    const found = newJobs(result.jobs, since, until, PER_SECTION);
    if(found.jobs.length) sections.push({...s, ...found});
  }
  return sections;
}

/** The message in Telegram's HTML format, kept under its length limit by dropping jobs from the end. */
export function renderPost(sections, {fx} = {}) {
  if(!sections.length) return '';
  const build = limit => {
    const parts = ['<b>New on WILSY today</b>'];
    for(const s of sections) {
      parts.push(`\n<b>${html(s.title)}</b> · ${s.count}${s.more ? '+' : ''} new`);
      for(const job of s.jobs.slice(0, limit)) {
        const pay = jobPay(job, fx);
        parts.push(`• <a href="${html(link(jobPath(job)))}">${html(clean(job.title, 100) || 'Untitled role')}</a> at ${html(clean(job.company, 60) || 'Company not specified')}\n  ${html(jobPlace(job))}${pay ? ` · ${html(pay)}` : ''}`);
      }
      parts.push(`<a href="${html(link(`/jobs?${s.query}`))}">See all ${html(s.title.toLowerCase())}</a>`);
    }
    parts.push('\nApply on the employer’s own site. WILSY never asks for money.');
    return parts.join('\n');
  };
  for(let limit = PER_SECTION; limit >= 1; limit--) { const text = build(limit); if(text.length <= MAX_LENGTH) return text; }
  return build(1).slice(0, MAX_LENGTH);
}

/** Posts one message through the Bot API. Links show no preview, so the post stays compact. */
export function createTelegramSender({token, chatId, fetcher = globalThis.fetch}) {
  if(!/^\d+:[A-Za-z0-9_-]{30,}$/.test(token || '')) throw new Error('TELEGRAM_BOT_TOKEN does not look like a bot token.');
  if(!/^(@[A-Za-z][A-Za-z0-9_]{4,}|-?\d{5,})$/.test(chatId || '')) throw new Error('TELEGRAM_CHAT_ID must be @channelname or a numeric id.');
  return async text => {
    const response = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({chat_id: chatId, text, parse_mode: 'HTML', link_preview_options: {is_disabled: true}}), signal: AbortSignal.timeout(20000)});
    const body = await response.json().catch(() => null);
    // The error never includes the token (it is only in the URL, which is not logged).
    if(!response.ok || !body?.ok) throw new Error(`Telegram refused the post (HTTP ${response.status}${body?.description ? `: ${String(body.description).slice(0, 120)}` : ''}).`);
    return body.result?.message_id ?? null;
  };
}

async function main() {
  const fx = JSON.parse(await fs.readFile(new URL('../frontend/data/exchange-rate.json', import.meta.url), 'utf8'));
  const publicDb = createRest({url: supabaseConfig.url, key: supabaseConfig.publishableKey});
  const sections = await buildPost({search: filters => searchJobs(publicDb, filters), fx});
  const text = renderPost(sections, {fx});
  if(!text) return console.log('Nothing new in the last 24 hours; no post.');
  const token = process.env.TELEGRAM_BOT_TOKEN || '', chatId = process.env.TELEGRAM_CHAT_ID || '';
  if(process.env.WILSY_TELEGRAM_SEND !== '1' || !token || !chatId) {
    console.log(`${!token || !chatId ? 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set' : 'Dry run (WILSY_TELEGRAM_SEND is not 1)'}; this is what would be posted:\n\n${text}`);
    return;
  }
  const id = await createTelegramSender({token, chatId})(text);
  console.log(JSON.stringify({posted: true, message_id: id, jobs: sections.reduce((n, s) => n + s.jobs.length, 0)}));
}
if(process.argv[1] && import.meta.filename === (await import('node:path')).resolve(process.argv[1])) await main();

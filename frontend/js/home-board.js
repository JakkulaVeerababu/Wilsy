import {escapeHtml as e} from './directory-core.js';
import {applyUrl, jobSalary, label, relativePostingLabel, postingLabel} from './jobs-core.js';
import {previewJobText} from './job-text.js';
import {icon} from './icons.js';
import {jobLogo} from './job-card.js';

// The homepage jobs board: a list of fresh roles on the left and the highlighted role on the right.
// Used by the build (first paint, works without scripts: every row is a link) and by home.js.
export const BOARD_SIZE = 7;
const UNKNOWN = new Set(['unspecified', 'unknown', 'not specified', 'other', 'na', 'n/a']);
const known = value => value && !UNKNOWN.has(String(value).toLowerCase()) ? label(value) : '';

/** The first place a role lists, plus how many more there are: "Calgary, AB, Canada +2". */
export function jobPlace(job) {
  const places = String(job.location || [job.city, job.state_region, job.country].filter(Boolean).join(', ')).split(';')
    .map(p => p.replace(/(?:\s*,){2,}/g, ',').replace(/^[\s,]+|[\s,]+$/g, '')).filter(Boolean);
  return places.length ? places[0] + (places.length > 1 ? ` +${places.length - 1}` : '') : '';
}
/** The site a role's Apply button opens, without "www.". */
export function applyHost(job) {
  const url = applyUrl(job.apply_url);
  return url ? new URL(url).hostname.replace(/^www\./, '') : '';
}
const disclosed = salary => salary.primary !== 'Salary not disclosed';

export function boardRow(job, {companies = [], fx, active = false, now = Date.now()} = {}) {
  const id = String(job.id), salary = jobSalary(job, fx), place = jobPlace(job);
  return `<li class="board-row${active ? ' is-active' : ''}" data-board-row="${e(id)}"><a href="/jobs?job=${encodeURIComponent(id)}">${jobLogo(job, companies)}<span class="board-row-main"><strong>${e(job.title)}</strong><span>${e(job.company)}${place ? `<i aria-hidden="true"></i>${e(place)}` : ''}</span></span><span class="board-row-side">${disclosed(salary) ? `<b>${e(salary.primary)}</b>` : ''}<span title="${e(postingLabel(job))}">${e(relativePostingLabel(job, now))}</span></span></a></li>`;
}

export function boardDetail(job, {companies = [], fx, saved = [], interactive = false, now = Date.now()} = {}) {
  if(!job) return '';
  const id = String(job.id), salary = jobSalary(job, fx), url = applyUrl(job.apply_url), host = applyHost(job), isSaved = saved.includes(id);
  const facts = [['Location', jobPlace(job)], ['Workplace', known(job.work_mode)], ['Job type', known(job.job_type)], ['Experience', known(job.experience_text)], ['Level', known(job.seniority_level)]]
    .filter(([, value]) => value).slice(0, 4);
  return `<div class="board-detail-inner" data-board-detail="${e(id)}">
    <div class="board-detail-head">${jobLogo(job, companies)}<p><strong>${e(job.company)}</strong><span>${e(relativePostingLabel(job, now))}</span></p>${job.is_company_verified === true ? '<span class="board-verified">Employer verified</span>' : ''}</div>
    <h3><a href="/jobs?job=${encodeURIComponent(id)}">${e(job.title)}</a></h3>
    <p class="board-pay${disclosed(salary) ? '' : ' is-undisclosed'}">${e(salary.primary)}${salary.secondary && salary.secondary !== 'Published in INR' ? ` <small>${e(salary.secondary)}</small>` : ''}</p>
    ${facts.length ? `<dl class="board-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>` : ''}
    <p class="board-about">${e(previewJobText(job.description, 420))}</p>
    <div class="board-actions">${url ? `<a class="board-apply" href="${e(url)}" target="_blank" rel="noopener noreferrer" aria-label="Apply for ${e(job.title)} at ${e(job.company)}">Apply ${icon('external')}</a>` : ''}<button class="board-save" type="button" data-save="${e(id)}" data-save-name="${e(job.title)} at ${e(job.company)}" aria-pressed="${isSaved}" aria-label="${isSaved ? 'Unsave' : 'Save'} ${e(job.title)} at ${e(job.company)}"${interactive ? '' : ' hidden'}>${isSaved ? 'Saved' : 'Save'}</button>${host ? `<span class="board-source">Opens <b>${e(host)}</b></span>` : ''}</div>
  </div>`;
}

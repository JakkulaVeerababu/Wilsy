import {escapeHtml as e} from '../js/directory-core.js';
import {jobLogo, profileFor, variedJobs} from '../js/job-card.js';
import {boardRow, boardDetail, applyHost, jobPlace, BOARD_SIZE} from '../js/home-board.js';
import {paySplit, lakhs, PAY_MIN, PAY_MAX, PAY_DEFAULT} from '../js/home-pay.js';
import {rupees} from '../js/take-home-core.js';
import {icon} from '../js/icons.js';
import {jobSalary, label} from '../js/jobs-core.js';
import {browseRoles, browseStages} from './landing-pages.mjs';
import {logoSize, logoOpaque} from './logo-size.mjs';
import {TOOLS, toolCard} from './feature-pages.mjs';

// The homepage's six tool cards, beside the in-hand pay slider; /tools lists them all.
const HOME_TOOLS = ['/resume-builder', '/resume-match', '/tracker', '/deadlines', '/scam-check', '/offer-compare'];

const json = value => JSON.stringify(value).replace(/</g,'\\u003c');
const count = value => Number(value || 0).toLocaleString('en-IN');
const companyLink = (item,companies) => profileFor({company_slug:item.slug,company:item.name},companies)
  ? `/companies/${encodeURIComponent(profileFor({company_slug:item.slug,company:item.name},companies).id)}`
  : `/jobs?company=${encodeURIComponent(item.name)}`;
// Each word becomes its own span so home.js can light the words in reading order as the reader scrolls.
// Tags pass through untouched. Without the script, or with reduced motion, every word shows lit.
const lit = html => html.replace(/(<[^>]+>)|([^<\s]+)/g,(m,tag,word)=>tag||`<span class="home-lw">${word}</span>`);
// Decorative shapes set inline with the display type; hidden from screen readers.
const shapeArrow = '<svg class="home-shape home-shape-arrow" viewBox="0 0 168 80" aria-hidden="true" focusable="false"><rect width="168" height="80" rx="40" fill="#d8f8a8"/><circle cx="128" cy="40" r="40" fill="#b6efd9"/><path d="M38 40h88m-24-24 24 24-24 24" fill="none" stroke="#1f45ec" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const shapeSpark = '<svg class="home-shape home-shape-spark" viewBox="0 0 80 80" aria-hidden="true" focusable="false"><path d="M40 0c3 22 18 37 40 40-22 3-37 18-40 40-3-22-18-37-40-40C22 37 37 22 40 0Z" fill="#a9ecd2"/></svg>';
const logoIds = ['google','microsoft','openai','nvidia','apple','amazon','meta','stripe','airbnb','netflix','uber','atlassian','anthropic','databricks','figma','notion'];

function featuredCard(item,companies) {
  return `<a class="home-featured-company" href="${companyLink(item,companies)}">
    ${jobLogo({company:item.name,company_slug:item.slug},companies)}<h3>${e(item.name)}</h3>
    <p><strong>${count(item.roles)}</strong> open role${Number(item.roles) === 1 ? '' : 's'}</p>
    ${item.verified === true ? `<span class="home-verified-label">Employer verified</span>` : '<span class="home-verified-label">Source-linked roles</span>'}
    <span class="home-featured-arrow" aria-hidden="true">${icon('arrow')}</span>
  </a>`;
}

// Wide wordmarks (Stripe, NVIDIA, Amazon) keep their real proportions and stand in for the name;
// square marks sit beside the company name.
function logoImage(logo) {
  const size = logoSize(logo), ratio = size ? size.width / size.height : 1;
  if(ratio < 1.8) return {wordmark:false, width:28, height:28};
  const width = Math.min(132, Math.round(24 * ratio));
  return {wordmark:true, width, height:Math.round(width / ratio)};
}
const pauseIcon = '<svg class="home-logo-pause" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="3.5" y="2.5" width="3" height="11" rx="1"/><rect x="9.5" y="2.5" width="3" height="11" rx="1"/></svg>';
const playIcon = '<svg class="home-logo-play" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 3.1v9.8a.9.9 0 0 0 1.37.77l7.6-4.9a.9.9 0 0 0 0-1.54l-7.6-4.9A.9.9 0 0 0 5 3.1Z"/></svg>';
// Employer logos; featured hiring companies come first. With 8 or more, the row drifts in a slow loop.
// The track is copy, real row, copy: the copies are aria-hidden and unfocusable, the loop moves by one
// row so it has no seam, and every real logo has logos on both sides, so the viewport can centre any of
// them for keyboard focus. home.js reveals the pause button, stops the loop offscreen and handles focus.
// Reduced motion shows the real row, still and wrapped.
export const MARQUEE_MIN = 8;
export function logoStrip(featured,companies) {
  const seen = new Set(), items = [];
  for(const c of [...featured.map(item=>profileFor({company:item.name,company_slug:item.slug},companies)),...logoIds.map(id=>companies.find(c=>c.id===id))]) {
    if(!c || seen.has(c.id)) continue;
    seen.add(c.id); items.push(c);
  }
  const list = items.slice(0,12);
  const row = copy => `<ul class="home-logo-row" role="list"${copy?' aria-hidden="true"':''}>${list.map(c=>{
    const img = logoImage(c.logo);
    return `<li><a class="home-logo${img.wordmark?' home-logo-wordmark':''}${logoOpaque(c.logo)?' home-logo-tile':''}" href="/companies/${encodeURIComponent(c.id)}"${copy?' tabindex="-1"':''}><img src="/${e(c.logo)}" alt="" width="${img.width}" height="${img.height}" loading="lazy" decoding="async"><span${img.wordmark?' class="sr-only"':''}>${e(c.name)}</span></a></li>`;
  }).join('')}</ul>`;
  if(list.length < MARQUEE_MIN) return `<div class="home-logo-marquee is-static">${row(false)}</div>`;
  return `<div class="home-logo-marquee" data-logo-marquee style="--logo-count:${list.length}"><button class="home-logo-toggle" type="button" aria-label="Pause the logo animation" title="Pause the logo animation" hidden>${pauseIcon}${playIcon}</button><div class="home-logo-viewport"><div class="home-logo-track">${row(true)}${row(false)}${row(true)}</div></div></div>`;
}

// The DSA tile's drawing: one ray per topic and one dot per pattern, from the roadmap's own data.
function patternBurst(topics) {
  const point = (angle, r) => `${(Math.cos(angle) * r).toFixed(1)}" cy="${(Math.sin(angle) * r).toFixed(1)}`;
  const dots = topics.map(({count: n}, i) => {
    const angle = i / topics.length * Math.PI * 2 - Math.PI / 2;
    return `<g style="--i:${i}">${Array.from({length: n}, (_, k) => `<circle cx="${point(angle + k * .035, 46 + k * 11.5)}" r="${(3.6 - k * .1).toFixed(1)}"/>`).join('')}</g>`;
  }).join('');
  return `<svg class="home-burst" viewBox="-206 -206 412 412" aria-hidden="true" focusable="false">${dots}</svg>`;
}
// Exams named on the government tile: well known, and all in the exam directory.
const TILE_EXAMS = ['upsc-cse', 'ssc-cgl', 'ibps-po', 'rrb-ntpc', 'gate-psu'];
const TILE_LOGOS = ['google', 'microsoft', 'openai', 'apple', 'airbnb', 'figma', 'anthropic', 'stripe', 'amazon', 'rippling', 'doordash', 'nvidia'];

function browse({dsaStats, dsaTopics = [], exams = [], companies}) {
  const chip = ([url,label,n]) => `<a href="${url}">${e(label)}${n?`<span>${count(n)}</span>`:''}</a>`;
  const go = `<span class="home-route-arrow" aria-hidden="true">${icon('arrow')}</span>`;
  const named = TILE_EXAMS.map(id => exams.find(x => x.id === id)).filter(Boolean);
  const logos = TILE_LOGOS.map(id => companies.find(c => c.id === id)).filter(c => c?.logo);
  return `<section class="home-browse home-section" id="browse" aria-labelledby="browse-title">
    <div class="home-section-heading home-display-heading"><div><p class="home-kicker">BROWSE</p><h2 id="browse-title" class="home-display">Start ${shapeArrow}<br><em>where you</em><br>${shapeSpark} are.</h2></div></div>
    <div class="home-browse-grid">
      <div class="home-browse-group"><h3>By role</h3><nav class="home-chip-list" aria-label="Jobs by role">${browseRoles.map(chip).join('')}</nav></div>
      <div class="home-browse-group"><h3>By career stage</h3><nav class="home-chip-list" aria-label="Jobs by career stage">${browseStages.map(chip).join('')}</nav></div>
    </div>
    <div class="home-route-grid">
      <a class="home-tile home-tile-companies" href="/companies#companies"><span class="home-tile-logos" aria-hidden="true">${logos.map(c=>`<span><img src="/${e(c.logo)}" alt="" width="30" height="30" loading="lazy" decoding="async"></span>`).join('')}</span><strong>${count(companies.length)} company profiles</strong><span>Salary examples and career links.</span>${go}</a>
      <a class="home-dsa-banner" href="/dsa">${patternBurst(dsaTopics)}<span class="home-dsa-stat"><b>${dsaStats?.patterns || dsaStats?.categories || 16}</b><small>${dsaStats?.patterns ? 'patterns' : 'topics'}</small></span><span class="home-dsa-copy"><strong>DSA roadmap</strong><span>${dsaStats?.categories || 16} topics to learn before your next interview, with your progress saved.</span></span>${go}</a>
      <a class="home-tile home-tile-hacks" href="/hackathons"><span class="home-tile-list" data-home-hacks aria-hidden="true"><span><b>Open challenges</b><i>Live</i></span><span><b>Prize money shown in rupees</b><i>₹</i></span><span><b>Solo or with a team</b><i>Both</i></span></span><strong>Hackathons</strong><span>Open challenges with dates and prizes.</span>${go}</a>
      <a class="home-tile home-tile-gov" href="/government-jobs"><span class="home-tile-list" aria-hidden="true">${named.map(x=>`<span><b>${e(x.shortName)}</b><i>${e(x.qualification)}</i></span>`).join('')}</span><strong>Government jobs</strong><span>${exams.length ? `Official notices and ${exams.length} exams, with eligibility and last dates.` : 'Official notices, eligibility and last dates.'}</span>${go}</a>
    </div>
    <a class="home-section-link home-browse-all" href="/jobs">All jobs ${icon('arrow')}</a>
  </section>`;
}

// "What does my CTC pay?": a slider with the same rules as /salary-calculator. Without scripts it shows one example.
function paySlider() {
  const {ctc, monthly, parts} = paySplit(PAY_DEFAULT);
  return `<div class="home-pay" data-home-pay>
    <p class="home-pay-label"><label for="home-pay-range">Salary on your offer letter</label><output for="home-pay-range" data-pay-ctc>${lakhs(PAY_DEFAULT)}</output></p>
    <input id="home-pay-range" type="range" min="${PAY_MIN}" max="${PAY_MAX}" step="0.5" value="${PAY_DEFAULT}" style="--fill:${((PAY_DEFAULT-PAY_MIN)/(PAY_MAX-PAY_MIN)*100).toFixed(2)}%">
    <div class="home-pay-presets" role="group" aria-label="Example salaries">${[4,8,12,20,35].map(n=>`<button type="button" data-pay-set="${n}" aria-pressed="${n===PAY_DEFAULT}">${n} LPA</button>`).join('')}</div>
    <p class="home-pay-month"><span>In your bank each month</span><strong data-pay-month>${rupees(monthly)}</strong></p>
    <div class="home-pay-bar" aria-hidden="true">${parts.map(([key,,value])=>`<span data-pay-bar="${key}"${value?'':' hidden'} style="flex-grow:${(value/ctc*100).toFixed(2)}"></span>`).join('')}</div>
    <dl class="home-pay-parts">${parts.map(([key,name,value])=>`<div data-part="${key}"><dt>${name}</dt><dd data-pay-part="${key}">${rupees(value)}</dd></div>`).join('')}</dl>
    <p class="home-pay-foot"><span>A yearly split under the new tax regime. An estimate.</span><a class="home-section-link" data-pay-link href="/salary-calculator?ctc=${ctc}">Full calculator ${icon('arrow')}</a></p>
  </div>`;
}

// Four frosted chips that float around the hero on wide screens: two hiring companies from the
// snapshot and two promises. Decorative, so hidden from screen readers and from phones.
function heroChips(featured,companies) {
  const logos = featured.map(item=>profileFor({company:item.name,company_slug:item.slug},companies)).filter(c=>c?.logo).slice(0,2);
  const logo = (c,n) => `<span class="hero-chip hero-chip-logo hero-chip-${n}"><img src="/${e(c.logo)}" alt="" width="26" height="26" decoding="async">${e(c.name)}</span>`;
  return `<div class="home-hero-chips" aria-hidden="true"><span class="hero-chip hero-chip-1">${icon('check')} Source verified</span>${logos[0]?logo(logos[0],2):''}${logos[1]?logo(logos[1],3):''}<span class="hero-chip hero-chip-4">${icon('rupee')} INR salary context</span></div>`;
}


// Questions answered in "How WILSY works"; build-site.mjs publishes the same list as FAQPage data.
export const HOME_FAQ = [
  ['Is WILSY free to use?', 'Yes. Searching, saving jobs and every tool are free. WILSY never charges a fee or asks for your résumé, and a free account is optional.'],
  ['Where do the jobs come from?', 'From employers’ own careers pages and the public job boards they use. Every listing links to its source, and the collection is refreshed through the day.'],
  ['Why is pay shown in rupees?', 'Pay published in another currency is converted at a dated reference exchange rate so you can compare it. Converted figures are estimates, not Indian offers or take-home pay.'],
  ['How do I apply for a job?', 'Choose Apply on any role. It opens the employer’s own listing, and you apply with them directly.'],
  ['How can I tell if a job offer is fake?', 'Genuine employers do not ask you to pay for a job, training or equipment. Paste a suspicious message into the free job scam check to see the warning signs.'],
  ['Do I need an account to save jobs?', 'No. Saved jobs stay on this device. A free account, opened with an email code, keeps them in sync on every device.'],
];
// Countries in the hero search; home.js adds the rest of the live list under "More countries".
export const HERO_COUNTRIES = ['India','United States','United Kingdom','Canada','Germany','Singapore','Ireland','Netherlands','Australia','Japan'];
// Shortcuts above the fresh jobs: each is a live search, and "View all jobs" follows the active one.
export const JOB_TABS = [['all','All',{}],['remote','Remote',{mode:'remote'}],['internship','Internships',{stage:'internship'}],['fresher','Freshers',{stage:'fresher'}],['india','India',{country:'India'}]];
const tabQuery = filters => new URLSearchParams(filters).toString();

export function homePage({snapshot, companies, guides, fx, dsaStats, dsaTopics, exams}) {
  const jobs = variedJobs(snapshot.jobs, BOARD_SIZE), featured = snapshot.featured.slice(0,6), stats = snapshot.stats || {};
  const stat = (key,value,label) => `<div><dt>${label}</dt><dd data-stat="${key}" data-value="${Number(value)||0}">${count(value)}</dd></div>`;
  const now = Date.now();
  const date = new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(snapshot.updatedAt));
  // The three steps show real values: where these jobs' Apply buttons lead, and one job's own details.
  const hosts = [...new Set(snapshot.jobs.map(applyHost).filter(h => h && h.length < 34))].slice(0,3);
  const sample = jobs.find(job => jobPlace(job) && job.job_type) || jobs[0] || {};
  return `<main id="main-content" class="home-shell">
  <section class="home-hero" aria-labelledby="home-title"><canvas class="home-hero-light" aria-hidden="true"></canvas>
    <div class="home-hero-copy">
      <p class="home-live-pill"><span></span> INTRODUCING THE WILSY INDEX</p>
      <h1 id="home-title">Find the work<br><em>that moves you forward.</em></h1>
      <p class="home-hero-lede">Real opportunities, researched for you. Every role links to its source, with INR salary context.</p>
      <form class="home-search" id="job-search-form" action="/jobs" method="get" role="search">
        <div class="home-search-query"><span class="home-search-plus">${icon('plus')}</span><label class="sr-only" for="job-search">Role, company or skill</label><input id="job-search" name="q" maxlength="200" autocomplete="off" placeholder="Ask for a role, company or skill" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="home-suggest" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd></div>
        <label class="home-search-location"><span class="sr-only">Country</span>${icon('pin')}<select id="job-location" name="country"><option value="">Anywhere</option>${HERO_COUNTRIES.map(c=>`<option value="${e(c)}">${e(c)}</option>`).join('')}</select></label>
        <button class="home-search-submit" type="submit">Search ${icon('arrow')}</button>
        <div class="home-suggest" id="home-suggest" role="listbox" aria-label="Search suggestions" hidden></div>
      </form>
      <nav class="home-quick-links" aria-label="Quick job searches"><span>Try</span><a href="/jobs?stage=internship">Internships</a><a href="/jobs?stage=fresher">Freshers</a><a href="/jobs?mode=remote">Remote</a><a href="/government-jobs">Government</a><a href="/jobs?time=today">Today</a></nav>
    </div>
    ${heroChips(featured,companies)}
  </section>
  <section class="home-opportunities home-section" id="fresh-opportunities" aria-labelledby="fresh-title">
    <div class="home-board">
      <div class="home-board-top"><h2 id="fresh-title">Hiring <em>right now.</em></h2>
        <dl class="home-live-stats" aria-label="The live collection">${stat('total',stats.total,'Live roles')}${stat('companies_count',stats.companies,'Hiring companies')}${stat('remote_count',stats.remote,'Remote roles')}</dl></div>
      <div class="home-board-bar"><div class="home-job-tabs" role="group" aria-label="Show fresh roles">${JOB_TABS.map(([key,label,filters],i)=>`<button type="button" data-job-tab="${key}" data-query="${e(tabQuery(filters))}" aria-pressed="${i===0}">${label}<span data-tab-count></span></button>`).join('')}</div><a class="home-section-link" id="home-jobs-all" href="/jobs">View all jobs ${icon('arrow')}</a></div>
      <div class="home-board-body" id="home-job-results"><ul class="board-list" role="list">${jobs.map((job,i)=>boardRow(job,{companies,fx,now,active:i===0})).join('')}</ul><div class="board-detail">${boardDetail(jobs[0],{companies,fx,now})}</div></div>
      <p class="home-board-foot"><span id="home-jobs-status" class="home-results-status" role="status">Published collection snapshot · ${e(date)}. Verify current availability with each employer.</span><a class="home-saved-link" href="/jobs?saved=1" hidden>View your saved roles ${icon('arrow')}</a></p>
    </div>
  </section>
  <section class="home-trust-strip" aria-label="Companies represented in the collection"><p>Roles and research from teams including</p>${logoStrip(featured,companies)}<p class="home-trust-line">Every listing links to its source. No affiliation or endorsement implied.</p></section>
  ${browse({dsaStats,dsaTopics,exams,companies})}
  <section class="home-featured home-section" aria-labelledby="featured-title">
    <div class="home-section-heading"><div><p class="home-kicker">TOP HIRING COMPANIES</p><h2 id="featured-title">Know the team before you apply.</h2></div><div class="home-rail-tools"><a class="home-section-link" href="/companies/all">All 1,000 companies ${icon('arrow')}</a><span class="home-rail-nav" hidden><button type="button" data-rail="-1" aria-label="Previous companies">${icon('arrow')}</button><button type="button" data-rail="1" aria-label="More companies">${icon('arrow')}</button></span></div></div>
    <div class="home-featured-rail" tabindex="0" role="region" aria-label="Featured companies; scroll horizontally for more">${featured.map(item=>featuredCard(item,companies)).join('')}</div>
    <p class="home-results-status">Role counts from ${e(date)}. Employer verification is shown only when recorded by the source.</p>
  </section>
  <section class="home-why home-section" id="how-jobs-work" aria-labelledby="why-title">
    <p class="home-kicker">HOW WILSY WORKS</p>
    <h2 id="why-title" class="home-statement" data-scroll-lit>${lit('Every role here links to the employer. Every detail is shown as published. The decision stays <em>yours.</em>')}</h2>
    <ol class="home-steps">
      <li><div class="home-step-art" aria-hidden="true">${hosts.map(h=>`<span class="step-host">${icon('link')}<b>${e(h)}</b></span>`).join('')}</div><h3>Straight from the source</h3><p>Every role links back to the employer’s own careers page.</p></li>
      <li><div class="home-step-art" aria-hidden="true">${[['Location',jobPlace(sample)],['Job type',label(sample.job_type)],['Pay',jobSalary(sample,fx).primary]].map(([k,v])=>`<span class="step-fact"><i>${k}</i><b>${e(v)}</b></span>`).join('')}</div><h3>Only what matters</h3><p>Location, experience and pay in rupees. Nothing guessed.</p></li>
      <li><div class="home-step-art home-step-fee" aria-hidden="true"><b>₹0</b><span>to search, save or apply</span></div><h3>Apply with the employer</h3><p>WILSY never asks for your résumé or charges a fee.</p></li>
    </ol>
    <div class="home-faq"><h3 class="home-faq-title">Common questions</h3>${HOME_FAQ.map(([q,a],i)=>`<details${i===0?' open':''}><summary>${e(q)}<span class="home-faq-icon" aria-hidden="true">${icon('plus')}</span></summary><p>${e(a)}</p></details>`).join('')}</div>
    <p class="home-why-foot">INR conversions are estimates, not Indian offers. <a class="home-section-link" href="/methodology">Our source methodology ${icon('arrow')}</a></p>
  </section>
  <section class="home-guides home-toolkit home-section" aria-labelledby="home-guides-title">
    <div class="home-section-heading"><div><p class="home-kicker">FREE TOOLS AND GUIDES</p><h2 id="home-guides-title">Tools for <em>every step.</em></h2></div><a class="home-section-link" href="/tools">All ${TOOLS.length} tools ${icon('arrow')}</a></div>
    <div class="home-toolkit-grid">${paySlider()}<div class="tool-grid home-tool-grid">${HOME_TOOLS.map(url=>toolCard(TOOLS.find(t=>t[0]===url))).join('')}</div></div>
    <div class="home-guide-line"><p class="home-guide-line-head"><span class="home-guide-line-label">Career guides</span><a class="home-guide-line-all" href="/guides">All guides ${icon('arrow')}</a></p>
      <ul class="home-guide-links">${guides.slice(0,3).map(guide=>`<li><a href="/guides/${e(guide.slug)}"><span>${e(guide.title)}</span>${icon('arrow')}</a></li>`).join('')}</ul></div>
  </section>
  <section class="home-final-cta" aria-labelledby="final-cta-title"><div class="only-signed-out"><p class="home-kicker">FREE ACCOUNT</p><h2 id="final-cta-title">Keep your search<br><em>on every device.</em></h2><p>Sync saved jobs, hackathons and searches with an email code. No password, no fee.</p></div><div class="only-signed-in"><p class="home-kicker">AI JOB MATCH</p><h2>Upload your resume,<br><em>see your best matches.</em></h2><p>Every live job scored from 100% down, from the skills and years in your resume. Your file stays on your device.</p></div><div class="home-final-actions"><a class="home-cta-primary only-signed-out" href="/jobs?saved=1" data-account-open>Create a free account ${icon('arrow')}</a><a class="home-cta-primary only-signed-in" href="/resume-match#resume-jobs">Match my resume ${icon('arrow')}</a><a class="home-cta-secondary" href="/jobs">Browse live jobs ${icon('arrow')}</a></div></section>
</main><script type="application/json" id="home-initial-data">${json({jobs,fx,updatedAt:snapshot.updatedAt})}</script><script type="module" src="/js/home.js"></script>`;
}

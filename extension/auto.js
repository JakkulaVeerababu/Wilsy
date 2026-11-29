// Auto apply, the background runner. The WILSY page (through wilsy-bridge.js) hands over the jobs the person
// chose, their details and their resume PDF. Jobs go one at a time: open the job in a tab, run apply-run.js,
// wait for its result (or for the person, when the site needs them), close the tab, pause, next.
// Everything is kept in chrome.storage.local, because Chrome stops this worker when it is idle.
importScripts('apply-core.js');

const MAX_JOBS = 25, GAP_MS = 4000, MAX_RESUME = 3 * 1024 * 1024 * 4 / 3 + 16;
const WILSY = /^https:\/\/(www\.)?wilsy\.in\/|^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//;
const get = async () => (await chrome.storage.local.get('autoRun')).autoRun || null;
const put = run => chrome.storage.local.set({autoRun: run});
// A run that is over keeps only its results: the resume and details are deleted from storage.
const end = async run => { run.running = false; delete run.resume; delete run.profile; await put(run); await chrome.storage.local.remove('autoCurrent'); };
const clean = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);

async function tell(run, extra = {}) {
  const summary = {type: 'auto-progress', total: run.jobs.length, index: run.index, results: run.results, running: run.running, waiting: run.waiting || null, ...extra};
  if (run.wilsyTabId != null) await chrome.tabs.sendMessage(run.wilsyTabId, summary).catch(() => {});
  chrome.action.setBadgeText({text: run.running ? `${Math.min(run.index + 1, run.jobs.length)}/${run.jobs.length}` : ''}).catch(() => {});
}

async function next(run) {
  if (!run.running) return;
  if (run.index >= run.jobs.length) { await end(run); return tell(run, {finished: true}); }
  const job = run.jobs[run.index];
  const url = WilsyApply.applyPageUrl(job.url);
  if (!url) { run.results[job.id] = {status: 'skipped', detail: 'no https link'}; run.index++; await put(run); await tell(run); return next(run); }
  await chrome.storage.local.set({autoCurrent: {job, profile: run.profile, resume: run.resume}});
  const tab = await chrome.tabs.create({url, active: true});
  Object.assign(run, {tabId: tab.id, phase: 'loading', waiting: null});
  await put(run); await tell(run);
}

async function finishJob(run, status, detail) {
  const job = run.jobs[run.index];
  run.results[job.id] = {status, detail: clean(detail, 80)};
  const tabId = run.tabId;
  run.index++; run.tabId = null; run.phase = null; run.waiting = null;
  await put(run); await tell(run);
  if (tabId != null) setTimeout(() => chrome.tabs.remove(tabId).catch(() => {}), status === 'applied' ? 1500 : 300);
  await new Promise(r => setTimeout(r, GAP_MS));
  return next(await get());
}

// The job's page finished loading: run the applier, or after a Submit that left the page, look for the "thank you".
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== 'complete') return;
  const run = await get();
  if (!run?.running || run.tabId !== tabId) return;
  if (run.phase === 'loading') {
    run.phase = 'running'; await put(run);
    chrome.scripting.executeScript({target: {tabId}, files: ['fill-core.js', 'apply-core.js', 'apply-run.js']})
      .catch(() => finishJob(run, 'skipped', 'page could not be opened'));
  } else if (run.phase === 'submitted') {
    const [result] = await chrome.scripting.executeScript({target: {tabId}, files: ['apply-core.js'],}).then(() =>
      chrome.scripting.executeScript({target: {tabId}, func: () => ({ok: WilsyApply.done(document.body?.innerText) || WilsyApply.successUrl(location.href)})})).catch(() => [null]);
    if (result?.result?.ok) return finishJob(run, 'applied', 'auto');
    run.phase = 'waiting'; run.waiting = 'not confirmed'; await put(run); await tell(run);
    chrome.scripting.executeScript({target: {tabId}, files: ['fill-core.js', 'apply-core.js', 'apply-run.js']}).catch(() => {});
  }
});
// The person closed the job's tab: count it as skipped and go on.
chrome.tabs.onRemoved.addListener(async tabId => {
  const run = await get();
  if (run?.running && run.tabId === tabId) finishJob(run, 'skipped', 'tab closed');
});

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  (async () => {
    if (sender.id !== chrome.runtime.id) return reply({error: 'not allowed'});
    const run = await get();
    switch (message?.type) {
      case 'auto-start': {
        if (!WILSY.test(sender.tab?.url || '') && !sender.url?.startsWith(chrome.runtime.getURL(''))) return reply({error: 'Only wilsy.in can start auto apply.'});
        if (run?.running) return reply({error: 'Auto apply is already running. Stop it first.'});
        const jobs = (Array.isArray(message.jobs) ? message.jobs : []).slice(0, MAX_JOBS)
          .map(j => ({id: clean(j.id, 20), title: clean(j.title, 160), company: clean(j.company, 120), url: clean(j.url, 1000)}))
          .filter(j => /^\d+$/.test(j.id) && /^https:\/\//.test(j.url));
        const p = message.profile || {};
        const profile = Object.fromEntries(['firstName', 'lastName', 'email', 'phone', 'location', 'currentCompany', 'linkedin', 'github', 'website'].map(k => [k, clean(p[k])]));
        const resume = message.resume && typeof message.resume.content === 'string' && message.resume.content.length < MAX_RESUME
          ? {name: clean(message.resume.name, 80).replace(/[^\w .-]/g, '') || 'Resume.pdf', content: message.resume.content} : null;
        if (!jobs.length) return reply({error: 'No jobs with an application link.'});
        if (!profile.email || !profile.firstName) return reply({error: 'Your name and email are needed.'});
        if (!resume) return reply({error: 'Your resume PDF (up to 3 MB) is needed.'});
        await chrome.storage.local.set({profile: {...(await chrome.storage.local.get('profile')).profile, ...profile}});
        const fresh = {running: true, jobs, profile, resume, index: 0, results: {}, wilsyTabId: sender.tab?.id ?? null, tabId: null, phase: null, startedAt: Date.now()};
        await put(fresh); reply({ok: true, total: jobs.length});
        return next(fresh);
      }
      case 'auto-stop': {
        if (!run) return reply({ok: true});
        await end(run);
        if (run.tabId != null) chrome.tabs.remove(run.tabId).catch(() => {});
        await tell(run, {finished: true, stopped: true});
        return reply({ok: true});
      }
      case 'auto-status': return reply(run ? {total: run.jobs.length, index: run.index, results: run.results, running: run.running, waiting: run.waiting || null} : {running: false});
      case 'auto-submitting': if (run?.running && sender.tab?.id === run.tabId) { run.phase = 'submitted'; await put(run); } return reply({ok: true});
      case 'auto-waiting': if (run?.running && sender.tab?.id === run.tabId) { run.phase = 'waiting'; run.waiting = clean(message.detail, 40); await put(run); await tell(run); } return reply({ok: true});
      case 'auto-result': {
        if (!run?.running || sender.tab?.id !== run.tabId || run.jobs[run.index]?.id !== String(message.jobId)) return reply({ok: false});
        reply({ok: true});
        return finishJob(run, ['applied', 'skipped'].includes(message.status) ? message.status : 'skipped', message.detail);
      }
      default: return reply({error: 'unknown'});
    }
  })();
  return true; // the reply comes later
});

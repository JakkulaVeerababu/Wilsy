// The popup: auto apply progress (with Stop), and the filler for the current tab when the person clicks.
const status = document.getElementById('status');
const auto = document.getElementById('auto'), autoStatus = document.getElementById('auto-status');
chrome.runtime.sendMessage({type: 'auto-status'}).then(run => {
  if (!run?.total) return;
  const applied = Object.values(run.results || {}).filter(r => r.status === 'applied').length;
  auto.hidden = false;
  autoStatus.textContent = run.running
    ? `Job ${Math.min(run.index + 1, run.total)} of ${run.total}. Applied so far: ${applied}.${run.waiting ? ' Waiting for you on the job’s tab.' : ''}`
    : `Finished: applied to ${applied} of ${run.total}.`;
  document.getElementById('stop').hidden = !run.running;
}).catch(() => {});
document.getElementById('stop').addEventListener('click', async () => { await chrome.runtime.sendMessage({type: 'auto-stop'}); autoStatus.textContent = 'Stopped.'; });
document.getElementById('fill').addEventListener('click', async () => {
  const {profile} = await chrome.storage.local.get('profile');
  if (!profile || !profile.email) { status.textContent = 'Add your details first: Edit my details.'; return; }
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  if (!tab || !/^https:\/\//.test(tab.url || '')) { status.textContent = 'Open a job application page (https) first.'; return; }
  try {
    const [result] = await chrome.scripting.executeScript({target: {tabId: tab.id, allFrames: false}, files: ['fill-core.js', 'fill.js']});
    const filled = result?.result?.filled ?? 0;
    status.textContent = filled ? `Filled ${filled} field${filled === 1 ? '' : 's'}. Check them, then press Submit yourself.` : 'No empty field it recognises here.';
  } catch {
    status.textContent = 'This page can’t be filled (browser pages and the Chrome Web Store are off limits).';
  }
});

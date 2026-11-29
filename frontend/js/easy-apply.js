import {RESUME_KEY} from './resume-core.js';
import {resumeContacts} from './resume-contacts.js';
import {readTracker, writeTracker, trackJob} from './tracker-core.js';
import {escapeHtml as e} from './directory-core.js';
import {track} from './analytics.js';

// Easy Apply on a job page: shown only when the employer or partner agreed to receive applications from WILSY
// (GET /api/apply). The form posts to /api/apply, which emails the employer; nothing is kept on WILSY.
const button = document.querySelector('[data-easy-apply]');
if(button) {
  const id = button.dataset.easyApply;
  let job = {}; try { job = JSON.parse(button.dataset.easyJob); } catch {}
  fetch(`/api/apply?job=${encodeURIComponent(id)}`).then(r => r.ok ? r.json() : null).then(data => { if(!data?.easy) return; button.hidden = false; const note = dialog.querySelector('[data-ea-why]'); if(note && data.via === 'listing') note.textContent = `Your application goes by email to the address in this job listing, which asks candidates to email their resume. WILSY keeps no copy.`; }).catch(() => {});

  let saved = ''; try { saved = localStorage.getItem(RESUME_KEY) || ''; } catch {}
  const c = resumeContacts(saved);
  const dialog = Object.assign(document.createElement('dialog'), {className: 'resume-queue-dialog easy-apply-dialog'});
  dialog.setAttribute('aria-labelledby', 'easy-apply-title');
  dialog.innerHTML = `<form class="easy-apply-form" novalidate>
    <p class="eyebrow">EASY APPLY</p><h2 id="easy-apply-title">${e(job.title || 'Apply')}</h2><p class="resume-job-meta">${e(job.company || '')}</p>
    <p class="salary-note" data-ea-why>Your application goes by email to ${e(job.company || 'the employer')}, who agreed to receive applications from WILSY. WILSY keeps no copy.</p>
    <div class="calc-field"><label for="ea-name">Full name</label><input id="ea-name" name="name" autocomplete="name" required maxlength="120" value="${e(c.name)}"></div>
    <div class="calc-field"><label for="ea-email">Email</label><input id="ea-email" name="email" type="email" autocomplete="email" required maxlength="200" value="${e(c.email)}"></div>
    <div class="calc-field"><label for="ea-phone">Phone</label><input id="ea-phone" name="phone" type="tel" autocomplete="tel" required maxlength="20" value="${e(c.phone)}"></div>
    <div class="calc-field"><label for="ea-link">LinkedIn or portfolio (optional)</label><input id="ea-link" name="linkedin" type="url" placeholder="https://" maxlength="300" value="${e(c.linkedin || c.portfolio || c.github)}"></div>
    <div class="calc-field"><label for="ea-resume">Resume (PDF, up to 3 MB)</label><input id="ea-resume" name="resume" type="file" accept="application/pdf,.pdf" required></div>
    <div class="calc-field"><label for="ea-note">Message to the employer (optional)</label><textarea id="ea-note" name="note" rows="4" maxlength="1500"></textarea></div>
    <div class="easy-apply-trap" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>
    <label class="calc-check easy-apply-consent"><input type="checkbox" name="consent" value="yes" required> <span>Send my application, resume and contact details to ${e(job.company || 'this employer')}. <a href="/privacy#easy-apply" target="_blank">How Easy Apply works</a></span></label>
    <p class="account-message" role="status" aria-live="polite" data-ea-message></p>
    <div class="queue-actions"><button class="primary-button" type="submit">Send application</button><button class="text-button" type="button" data-ea-close>Cancel</button></div>
  </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form'), message = dialog.querySelector('[data-ea-message]'), send = form.querySelector('[type=submit]');
  button.addEventListener('click', () => { dialog.showModal(); form.querySelector('input:invalid, input')?.focus(); });
  dialog.addEventListener('click', event => { if(event.target === dialog || event.target.closest('[data-ea-close]')) dialog.close(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const file = form.resume.files?.[0];
    if(!form.reportValidity()) return;
    if(file && file.size > 3 * 1024 * 1024) { message.textContent = 'Your resume must be under 3 MB.'; return; }
    const data = new FormData(form); data.set('job_id', id);
    send.disabled = true; message.textContent = 'Sending…';
    try {
      const response = await fetch('/api/apply', {method: 'POST', body: data});
      const result = await response.json().catch(() => ({}));
      if(!response.ok || !result.ok) { message.textContent = result.error || 'The application could not be sent. Try again.'; return; }
      try { writeTracker(localStorage, trackJob(readTracker(localStorage), job, 'applied')); } catch {}
      track('easy_apply', {job: id});
      form.innerHTML = `<p class="eyebrow">SENT</p><h2>Application sent</h2><p>${e(job.company || 'The employer')} has your application and resume by email, and can reply to you at ${e(String(data.get('email')))}. It’s in your <a href="/tracker">application tracker</a> as Applied.</p><div class="queue-actions"><button class="primary-button" type="button" data-ea-close>Done</button></div>`;
      button.textContent = 'Applied with Easy Apply'; button.disabled = true;
    } catch { message.textContent = 'You seem to be offline. Try again.'; }
    finally { if(send.isConnected) send.disabled = false; }
  });
}

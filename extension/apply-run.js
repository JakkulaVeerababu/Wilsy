// Auto apply, in one job's tab (injected by auto.js after the page loads). Finds the form, fills the person's
// details, attaches their resume and presses Submit. It stops and asks the person when the site shows a
// "prove you're human" box, needs an account, or asks questions only the person can answer: it never tries to
// get past a CAPTCHA. Reports back to auto.js with {type: 'auto-result'}; the person's buttons do the same.
(async function () {
  if (window.__wilsyAutoRan) return;
  window.__wilsyAutoRan = true;
  const {pickField, valueFor} = globalThis.WilsyFill;
  const A = globalThis.WilsyApply;
  const {autoCurrent: c} = await chrome.storage.local.get('autoCurrent');
  if (!c?.job) return;
  const send = (status, detail = '') => chrome.runtime.sendMessage({type: 'auto-result', jobId: c.job.id, status, detail}).catch(() => {});
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const shown = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const pageText = () => (document.body?.innerText || '').slice(0, 20000);

  const labelOf = el => {
    const parts = [];
    if (el.id) for (const l of document.querySelectorAll(`label[for="${CSS.escape(el.id)}"]`)) parts.push(l.textContent);
    const wrap = el.closest('label'); if (wrap) parts.push(wrap.textContent);
    if (el.getAttribute('aria-label')) parts.push(el.getAttribute('aria-label'));
    for (const id of (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)) parts.push(document.getElementById(id)?.textContent || '');
    if (!parts.length) { const box = el.closest('.field, .application-question, .form-group, [class*="field"], [class*="question"]'); const l = box?.querySelector('label, legend'); if (l) parts.push(l.textContent); }
    return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  };
  const setValue = (el, value) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value); // React-controlled inputs too
    el.dispatchEvent(new Event('input', {bubbles: true}));
    el.dispatchEvent(new Event('change', {bubbles: true}));
    el.dispatchEvent(new Event('blur', {bubbles: true}));
  };
  const mark = (el, colour) => { el.style.outline = `2px solid ${colour}`; el.style.outlineOffset = '2px'; };

  // A bar at the bottom of the page: what happened, and buttons when the person has to act.
  function banner(text, buttons = []) {
    document.getElementById('wilsy-auto-note')?.remove();
    const note = document.createElement('div');
    note.id = 'wilsy-auto-note'; note.setAttribute('role', 'status');
    note.style.cssText = 'position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;max-width:620px;margin:auto;padding:14px 16px;border-radius:14px;background:#0f172a;color:#fff;font:14px/1.5 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)';
    const p = document.createElement('p'); p.style.margin = '0 0 8px'; p.textContent = `WILSY auto apply · ${c.job.title} at ${c.job.company}. ${text}`;
    note.append(p);
    for (const [label, status, primary] of buttons) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.style.cssText = `margin:4px 8px 0 0;padding:7px 14px;border-radius:9px;cursor:pointer;font:600 14px system-ui,sans-serif;${primary ? 'background:#2b59ff;color:#fff;border:0' : 'background:none;color:#fff;border:1px solid #fff'}`;
      b.onclick = () => { send(status, 'by you'); note.remove(); };
      note.append(b);
    }
    document.body.append(note);
  }
  const askPerson = (why, detail) => {
    banner(`${why} Then press the site’s Submit button and click “I submitted it”.`, [['I submitted it, next job', 'applied', true], ['Skip this job', 'skipped']]);
    chrome.runtime.sendMessage({type: 'auto-waiting', jobId: c.job.id, detail}).catch(() => {});
  };

  const fields = () => [...document.querySelectorAll('input, textarea, select')].filter(el => !el.disabled && (el.type === 'file' || shown(el)));
  const hasForm = () => fields().some(el => el.type === 'email' || el.type === 'file' || /e ?mail/i.test(labelOf(el) + ' ' + el.name));

  // 1. The form: on the page already, or one click away ("Apply for this job").
  for (let i = 0; i < 20 && !hasForm(); i++) {
    if (i === 3 || i === 10) {
      const opener = [...document.querySelectorAll('a, button')].find(el => shown(el) && A.isOpenFormText(el.textContent));
      if (opener && !(opener.target === '_blank')) opener.click();
    }
    await wait(500);
  }
  if (A.signInWall({hasPassword: [...document.querySelectorAll('input[type=password]')].some(shown), text: pageText()})) {
    return askPerson('This site needs you to sign in or make an account before applying.', 'needs an account');
  }
  if (!hasForm()) return askPerson('WILSY couldn’t find the application form on this page. Find it and apply yourself.', 'no form found');

  // 2. The person's details, into empty fields WILSY recognises. Pages built with React often wipe values typed
  // in while they are still starting up (seen on Greenhouse), so check again after a moment and refill what was
  // cleared, a few times.
  const mine = new Map(); // field → the value WILSY put in
  for (let pass = 0; pass < 4; pass++) {
    for (const el of fields()) {
      if (el.type === 'file' || el.tagName === 'SELECT' || el.readOnly) continue;
      if (mine.has(el)) { if (!el.value) setValue(el, mine.get(el)); continue; }
      if (el.value) continue;
      const key = pickField({type: el.type, label: labelOf(el), name: el.name, id: el.id, placeholder: el.placeholder, autocomplete: el.getAttribute('autocomplete')});
      const value = key && valueFor(key, c.profile);
      if (value) { setValue(el, value); mark(el, '#2563eb'); mine.set(el, value); }
    }
    await wait(1200);
    if ([...mine.keys()].every(el => !el.isConnected || el.value)) break;
  }

  // 3. The resume, into the file field that fits it best.
  const files = [...document.querySelectorAll('input[type=file]')].filter(el => !el.disabled)
    .map(el => ({el, score: A.resumeFieldScore(labelOf(el) + ' ' + el.name + ' ' + el.id)})).filter(f => f.score >= 0).sort((a, b) => b.score - a.score);
  let attached = false;
  if (files.length && c.resume?.content) {
    const bytes = Uint8Array.from(atob(c.resume.content), ch => ch.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], c.resume.name || 'Resume.pdf', {type: 'application/pdf'}));
    files[0].el.files = data.files;
    files[0].el.dispatchEvent(new Event('input', {bubbles: true}));
    files[0].el.dispatchEvent(new Event('change', {bubbles: true}));
    attached = true;
    await wait(2500); // some sites read the resume and fill fields from it
  }

  // 4. Anything required that is still empty is a question for the person.
  const empty = fields().filter(el => {
    if (!(el.required || el.getAttribute('aria-required') === 'true')) return false;
    if (el.type === 'file') return !el.files?.length;
    if (el.type === 'checkbox') return !el.checked;
    if (el.type === 'radio') return !document.querySelector(`input[type=radio][name="${CSS.escape(el.name)}"]:checked`);
    return !String(el.value || '').trim();
  });
  empty.forEach(el => mark(el, '#f59e0b'));
  const captcha = [...document.querySelectorAll('iframe')].some(f => shown(f) && A.blockingCaptcha(f.src)) || [...document.querySelectorAll('.h-captcha, .cf-turnstile, .g-recaptcha:not([data-size=invisible])')].some(shown);
  if (empty.length || captcha) {
    const parts = [];
    if (attached) parts.push('Your details are filled and your resume is attached.');
    if (empty.length) parts.push(`Answer the ${empty.length} question${empty.length === 1 ? '' : 's'} outlined in orange.`);
    if (captcha) parts.push('Tick the “I’m not a robot” box.');
    return askPerson(parts.join(' '), captcha ? 'captcha' : 'questions');
  }

  // 5. Submit, then look for the site's "thank you".
  const submit = [...document.querySelectorAll('button, input[type=submit]')].find(el => shown(el) && !el.disabled && (el.type === 'submit' && /submit|apply|send/i.test(el.textContent || el.value) || A.isSubmitText(el.textContent || el.value)));
  if (!submit) return askPerson('Everything is filled, but WILSY couldn’t find the Submit button.', 'no submit button');
  await chrome.runtime.sendMessage({type: 'auto-submitting', jobId: c.job.id}).catch(() => {});
  submit.click();
  for (let i = 0; i < 24; i++) {
    await wait(500);
    if (A.done(pageText()) || A.successUrl(location.href)) { banner('Applied. Moving to the next job…'); return send('applied', 'auto'); }
    if ([...document.querySelectorAll('iframe')].some(f => shown(f) && A.blockingCaptcha(f.src))) return askPerson('The site asked you to prove you’re human.', 'captcha');
  }
  if (A.failed(pageText())) return askPerson('The site says something is missing or wrong (see its messages).', 'site errors');
  askPerson('WILSY pressed Submit but didn’t see a confirmation. Check the page.', 'not confirmed');
})();

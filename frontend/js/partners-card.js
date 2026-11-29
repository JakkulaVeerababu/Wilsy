// The "funding and partners" popup, shown a moment after someone opens WILSY. On wider screens it sits in
// the middle over a dimmed page; on phones it is a card at the bottom that leaves the page usable.
// ×, Esc or a click outside closes it, and it stays hidden for 30 days. Only the time it was closed is
// kept, in this browser.

export const CARD_KEY = 'wilsy-partners-card';
export const HIDE_DAYS = 30;
const SKIP = /^\/(?:partners|feature-job|pricing|refund-policy|embed|404)(?:\/|$)/;

/** Whether to show the card on this path, given when it was last closed (ms, or null). */
export function shouldShowCard(path, closedAt, now = Date.now()) {
  if(SKIP.test(path || '/')) return false;
  const at = Number(closedAt);
  return !(at > 0 && now - at < HIDE_DAYS * 864e5);
}

const logo = `<svg width="44" height="44" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><defs><linearGradient id="pc-a" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse"><stop stop-color="#6d9bff"/><stop offset=".48" stop-color="#2b59ff"/><stop offset="1" stop-color="#5b3df5"/></linearGradient></defs><rect width="40" height="40" rx="12" fill="url(#pc-a)"/><path d="M8.6 13.4 13.8 28l6.2-14 6.2 14 5.2-12.2" fill="none" stroke="#fff" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32.2" cy="10.6" r="2.7" fill="#7dffc4"/></svg>`;

export function partnersCardHtml() {
  return `<div class="partners-card-art">${logo}<span class="partners-card-chips" aria-hidden="true"><span>Jobs</span><span>Hackathons</span><span>Courses</span></span></div>
<div class="partners-card-copy"><p class="partners-card-eyebrow">FUNDING AND PARTNERS</p><h2 id="partners-card-title">Help us help students</h2>
<p>WILSY is free for every student and job seeker: live jobs, hackathons, contests, free courses, scholarships, government jobs and 27 career tools in one place.</p>
<p>We’re looking for <strong>funding and partners</strong>: companies, colleges and investors who want to help students.</p>
<a class="primary-button" href="/partners" data-partners-go>Partner with WILSY</a></div>
<button class="partners-card-close" type="button" data-partners-close aria-label="Close">×</button>`;
}

if(globalThis.document && window.top === window) {
  let closedAt = null;
  try { closedAt = localStorage.getItem(CARD_KEY); } catch {}
  if(shouldShowCard(location.pathname, closedAt)) {
    const remember = () => { try { localStorage.setItem(CARD_KEY, String(Date.now())); } catch {} };
    const show = () => {
      const back = document.createElement('div');
      back.className = 'partners-backdrop';
      const card = document.createElement('aside');
      card.className = 'partners-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-labelledby', 'partners-card-title');
      card.innerHTML = partnersCardHtml();
      const close = () => {
        remember(); card.classList.remove('is-open'); back.classList.remove('is-open'); removeEventListener('keydown', onKey);
        setTimeout(() => { card.remove(); back.remove(); }, 250);
      };
      const onKey = event => { if(event.key === 'Escape') close(); };
      card.querySelector('[data-partners-close]').addEventListener('click', close);
      card.querySelector('[data-partners-go]').addEventListener('click', remember);
      back.addEventListener('click', close);
      addEventListener('keydown', onKey);
      document.body.append(back, card);
      requestAnimationFrame(() => { back.classList.add('is-open'); card.classList.add('is-open'); });
    };
    setTimeout(show, 1200);
  }
}

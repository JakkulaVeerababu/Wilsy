import {takeHome, rupees} from './take-home-core.js';

// The in-hand pay slider on the homepage. Same rules and defaults as /salary-calculator.
export const PAY_MIN = 3, PAY_MAX = 60, PAY_DEFAULT = 12;
export const lakhs = value => `₹${Number(value).toLocaleString('en-IN')} LPA`;

/** Where a CTC goes in a year: the four parts always add up to the CTC. */
export function paySplit(lpa) {
  const ctc = Math.round(Number(lpa) * 1e5), r = takeHome({ctc}), pf = r.employeePf + r.employerPf;
  return {ctc, monthly: r.monthly, parts: [
    ['hand', 'In hand', r.annual], ['pf', 'Your PF, both shares', pf], ['tax', 'Income tax', r.tax],
    ['rest', 'Gratuity and other', Math.max(0, ctc - r.annual - pf - r.tax)],
  ]};
}

export function mountPaySlider(root) {
  const input = root?.querySelector('input[type="range"]');
  if(!input) return;
  const out = root.querySelector('[data-pay-month]'), ctc = root.querySelector('[data-pay-ctc]'), link = root.querySelector('[data-pay-link]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let shown = paySplit(input.value).monthly, frame = 0;
  const roll = to => {
    cancelAnimationFrame(frame);
    if(reduce.matches || document.hidden) {shown = to;out.textContent = rupees(to);return;}
    const step = () => {shown += (to - shown) * .28;if(Math.abs(to - shown) < 1) shown = to;out.textContent = rupees(shown);if(shown !== to) frame = requestAnimationFrame(step);};
    step();
  };
  const update = () => {
    const split = paySplit(input.value);
    ctc.textContent = lakhs(input.value);
    input.style.setProperty('--fill', `${(input.value - PAY_MIN) / (PAY_MAX - PAY_MIN) * 100}%`);
    input.setAttribute('aria-valuetext', `${lakhs(input.value)}, about ${rupees(split.monthly)} a month in hand`);
    for(const [key, , value] of split.parts) {
      const bar = root.querySelector(`[data-pay-bar="${key}"]`);
      bar.hidden = !value;bar.style.flexGrow = String(value / split.ctc * 100);
      root.querySelector(`[data-pay-part="${key}"]`).textContent = rupees(value);
    }
    link.href = `/salary-calculator?ctc=${split.ctc}`;
    root.querySelectorAll('[data-pay-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.paySet === input.value)));
    roll(split.monthly);
  };
  input.addEventListener('input', update);
  root.addEventListener('click', event => {const b = event.target.closest('[data-pay-set]');if(b) {input.value = b.dataset.paySet;update();}});
  update();
}

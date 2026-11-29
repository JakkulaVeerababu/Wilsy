// Auto apply rules, with no page or browser access so the tests can run them. A classic script (no import/export)
// so Chrome can inject it; it sets globalThis.WilsyApply. Used by apply-run.js (in the job's tab) and auto.js.
(function (root) {
  // The page a job's link should open on: Lever and Ashby put the form one step after the description.
  function applyPageUrl(url) {
    let u;
    try { u = new URL(url); } catch { return null; }
    if (u.protocol !== 'https:') return null;
    const job = /^\/[^/]+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/?$/i;
    if (u.hostname === 'jobs.lever.co' && job.test(u.pathname)) u.pathname = u.pathname.replace(/\/?$/, '/apply');
    if (u.hostname === 'jobs.ashbyhq.com' && job.test(u.pathname)) u.pathname = u.pathname.replace(/\/?$/, '/application');
    return u.toString();
  }

  // A "prove you're human" box the person must answer. Invisible reCAPTCHA (score only, no box) is not one.
  function blockingCaptcha(src) {
    const s = String(src || '');
    if (/recaptcha\/(api2|enterprise)\/anchor/.test(s)) return !/[?&]size=invisible/.test(s);
    return /hcaptcha\.com\/captcha|challenges\.cloudflare\.com|turnstile|arkoselabs|funcaptcha|recaptcha\/(api2|enterprise)\/bframe/.test(s);
  }

  const SUCCESS = /thank(s| you)\b.{0,40}\b(appl|interest|submi)|application (has been |was |is )?(successfully )?(submitted|received|sent|complete)|we('ve| have) (successfully )?received your application|successfully (applied|submitted)|your application is (in|on its way)/i;
  const FAILED = /(this field|this question) is required|is required\b|please (fill|complete|enter|select|answer|upload)|(invalid|incorrect) (email|phone|value)|there (was|were) (an )?(error|problem)s?|fix the errors/i;
  const done = text => SUCCESS.test(String(text || ''));
  const failed = text => FAILED.test(String(text || ''));
  const successUrl = url => /\/(thanks|thank-you|thankyou|confirmation|confirmed|success|submitted|application-submitted)(\/|$|\?)/i.test(String(url || ''));

  // The button that sends the form, from its text or value.
  const SUBMIT = /^(submit( (my |your )?application)?|apply( now)?|send( my)? application|apply for this (job|position|role)|submit and apply|complete application)$/i;
  const isSubmitText = text => SUBMIT.test(String(text || '').replace(/\s+/g, ' ').trim());
  // A link or button that opens the form from the job description.
  const OPEN_FORM = /^(apply( now| for this (job|position|role))?|i'?m interested|apply on company (site|website)|start (your )?application)$/i;
  const isOpenFormText = text => OPEN_FORM.test(String(text || '').replace(/\s+/g, ' ').trim());

  // How well a file field fits the resume: resume or CV first, anything else last, a cover letter never.
  function resumeFieldScore(label) {
    const t = String(label || '').toLowerCase();
    if (/cover|transcript|portfolio|photo|picture|certificate|id proof/.test(t)) return -1;
    if (/resume|résumé|\bcv\b|curriculum/.test(t)) return 2;
    return 0;
  }

  // A page that needs an account first (Workday, iCIMS, Taleo and many company portals).
  const signInWall = ({hasPassword, text}) => !!hasPassword || /create (an )?account to apply|sign in to apply|log ?in to apply/i.test(String(text || ''));

  root.WilsyApply = {applyPageUrl, blockingCaptcha, done, failed, successUrl, isSubmitText, isOpenFormText, resumeFieldScore, signInWall};
})(globalThis);

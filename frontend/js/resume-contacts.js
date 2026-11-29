// The contact details at the top of a resume: name, email, phone and profile links. Pure, no network:
// the apply list on /resume-match shows them with copy buttons. Nothing here leaves the browser.

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
// Indian numbers with or without +91, and other numbers written with a leading +.
const PHONE = /(?:\+91[\s-]?)?(?<![\d])[6-9]\d{4}[\s-]?\d{5}(?![\d])|\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}/;
const LINK = (host) => new RegExp(`(?:https?://)?(?:www\\.)?${host}/[A-Za-z0-9_./%-]+`, 'i');

const tidyLink = url => url ? (/^https?:\/\//i.test(url) ? url : 'https://' + url).replace(/[.,;)]+$/, '') : '';

/** {name, email, phone, linkedin, github, portfolio}: each '' when the resume does not show it. */
export function resumeContacts(text) {
  const source = String(text || '').slice(0, 30000);
  const lines = source.split(/\n/).map(l => l.trim()).filter(Boolean);
  // The name: the first short line of letters only, near the top ("Priya Sharma", "RAHUL K").
  const nameLine = lines.slice(0, 6).find(l => /^[A-Za-z][A-Za-z.' -]{1,40}$/.test(l) && l.split(/\s+/).length <= 4 &&
    !/\b(resume|curriculum|vitae|cv|profile|summary|contact|experience|education|skills?|projects?|objective|about|work|internships?|certifications?|achievements?)\b/i.test(l)) || '';
  const name = nameLine === nameLine.toUpperCase()
    ? nameLine.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()) : nameLine;
  const email = source.match(EMAIL)?.[0] || '';
  const phone = (source.match(PHONE)?.[0] || '').replace(/\s+/g, ' ').trim();
  const linkedin = tidyLink(source.match(LINK('linkedin\\.com'))?.[0]);
  const github = tidyLink(source.match(LINK('github\\.com'))?.[0]);
  const portfolio = tidyLink([...source.matchAll(/(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+\.(?:dev|me|io|in|com|app|site|vercel\.app|netlify\.app|github\.io)(?:\/[A-Za-z0-9_./%-]*)?/gi)]
    .map(m => m[0]).find(u => !/linkedin|github\.com|gmail|yahoo|outlook|hotmail|@/i.test(u) && !EMAIL.test(u) && !source.includes('@' + u)) || '');
  return {name, email, phone, linkedin, github, portfolio};
}

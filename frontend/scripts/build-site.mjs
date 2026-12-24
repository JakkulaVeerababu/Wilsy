import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {site} from '../js/site-config.js';
import {inr,salaryRange,usdTextToInr} from '../js/pay-format.js';
import {escapeHtml as e, safeHref} from '../js/directory-core.js';
import {guides,policyPages,programPages} from './site-content.mjs';
import {paymentPolicyPages,featureJobBody} from './payments-content.mjs';
import {header,footer,documentPage,jsonld,bundleCss,finishHead,deploymentBuildId} from './page-shell.mjs';
import {jobsPage} from './jobs-page.mjs';
import {homePage, HOME_FAQ} from './home-page.mjs';
import {hackathonsPage} from './hackathons-page.mjs';
import {competitionsPage,eventsPage,coursesPage,contestsPage} from './opportunity-pages.mjs';
import {curatedSections,curatedListing,curatedArticle,entries as curatedEntries} from './curated-pages.mjs';
import {governmentJobsPage} from './government-jobs-page.mjs';
import {fetchJobSnapshot} from './job-snapshot.mjs';
import {loadDsaProject,dsaPage,writeDsaAssets} from './dsa-page.mjs';
import {landingPages,landingUrl} from './landing-pages.mjs';
import {fetchLandingJobs,publishable,pageWorthy,jobPath,landingBody,jobPageOptions} from './job-pages.mjs';
import {serviceWorker,shellAssets} from './service-worker.mjs';
import {trackerBody,salariesBody,calculatorBody,offerBody,resumeBody,copyBody,applyKitBody,scamBody,hikeBody,gratuityBody,noticeBody,lettersBody,resumeBuilderBody,deadlinesBody,ageBody,typingBody,settlementBody,interviewBody,govPayBody,epfBody,cgpaBody,experienceBody,toolsBody,embedBody,searchIndex} from './feature-pages.mjs';
import {staticDeadlines} from '../js/deadlines-core.js';
import {skillStats,skillsIndexBody,skillBody,skillStructured} from './skill-pages.mjs';
import {myWilsyBody,hiringSignalsHtml,certsBody,startupJobs,globalJobs,listStats,startupJobsBody,globalJobsBody} from './career-pages.mjs';
import {CATALOG as CERT_CATALOG} from '../js/certs-core.js';
import {skillSlug} from '../js/skills-core.js';
import {hiringTrends,trendsBody} from './trends.mjs';
import {jobFeed} from './feeds.mjs';
import {salaryRows} from '../js/salary-core.js';
import {fetchAllLiveJobs,jobSitemap,rolesByCompany} from './live-jobs.mjs';
import {roleRow} from '../js/company-jobs.js';

const data = JSON.parse(await fs.readFile('data/companies.json','utf8'));
const fx = JSON.parse(await fs.readFile('data/exchange-rate.json','utf8'));
const companies = data.companies;
const out = path.resolve('dist');
if (out !== path.join(process.cwd(),'dist')) throw new Error('Unexpected build output');
await fs.rm(out,{recursive:true,force:true});
await fs.mkdir(out,{recursive:true});
const money = s => salaryRange(s,n=>inr(n,fx.rate));
const href = url => e(safeHref(url));
const external = (url,label,cls='') => `<a class="${cls}" href="${href(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
const pageUrl = c => '/companies/'+encodeURIComponent(c.id);
const dsaProject = await loadDsaProject();

const fallbackHomeSnapshot = JSON.parse(await fs.readFile('data/jobs-home.json','utf8'));
async function loadHomeSnapshot() {
  // Deterministic/offline by default. Deployments may explicitly refresh public data.
  if(process.env.WILSY_REFRESH_JOBS !== '1') return fallbackHomeSnapshot;
  try {
    return await fetchJobSnapshot();
  } catch {
    console.warn('Live snapshot refresh unavailable; using the dated public snapshot.');
    return fallbackHomeSnapshot;
  }
}
const sitemap = [];
const bundles = new Map();
const bundle = html => bundleCss(html,{cache:bundles,read:name=>fs.readFile('css/'+name+'.css','utf8'),
  save:async(file,css)=>{await fs.mkdir(path.join(out,'css'),{recursive:true});await fs.writeFile(path.join(out,'css',file),css);}});
// One id per build. The service worker names its caches with it and compares it with each page's
// <meta name="wilsy-build">, so a deploy never mixes old and new files. On Vercel it comes from the deployment id,
// which the job-page function also sees; elsewhere it is a hash of the scripts, styles and fonts.
const buildId = deploymentBuildId() || await (async()=>{
  const hash = crypto.createHash('sha256').update(String(process.env.WILSY_DSA_SUPABASE_URL||'')+String(process.env.WILSY_DSA_SUPABASE_ANON_KEY||''));
  for(const dir of ['js','css','dsa-source','assets/fonts'])for(const name of (await fs.readdir(dir)).sort())hash.update(name).update(await fs.readFile(path.join(dir,name)));
  return hash.update(await fs.readFile('scripts/service-worker.mjs')).digest('hex').slice(0,12);
})();
async function write(route,html,include=true) {
  const file=route==='/'?'index.html':route.slice(1)+'.html';
  const target=path.join(out,file);
  if(!target.startsWith(out+path.sep))throw new Error('Unsafe output route');
  await fs.mkdir(path.dirname(target),{recursive:true});
  await fs.writeFile(target,finishHead(await bundle(html),{buildId}));
  if(include)sitemap.push(route);
}
const hero = (eyebrow,title,description) => `<div class="editorial-hero"><p class="eyebrow">${e(eyebrow)}</p><h1>${e(title)}</h1><p>${e(description)}</p></div>`;
const breadcrumb = (label,mid) => `<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span>${mid?`<a href="${mid.url}">${mid.label}</a><span>/</span>`:''}<span aria-current="page">${e(label)}</span></nav>`;
const guideCard = g => `<a class="guide-card" href="/guides/${g.slug}"><div class="guide-card-meta"><span>${g.category}</span><span>${g.minutes} MIN READ</span></div><h3>${g.title}</h3><p>${g.description}</p><span class="guide-card-link">Read the guide <span></span></span></a>`;
export const guideSection = `<section class="guides-section" aria-labelledby="guides-heading"><div class="guides-heading"><div><p class="eyebrow">THE NEXT MOVE</p><h2 id="guides-heading">A little guidance goes a long way.</h2></div><a href="/guides">All career guides</a></div><div class="guide-card-grid">${guides.map(guideCard).join('')}</div></section>`;

// Keep the directory's working filters and interactions; add crawlable content and shared navigation.
let home = await fs.readFile('index.html','utf8');
home=home.replace(/<header class="site-header">[\s\S]*?<\/header>/,header('companies'))
 .replace(/<footer class="site-footer[\s\S]*?<\/footer>/,footer())
 .replace(/\s*<script async src="https:\/\/pagead2\.googlesyndication\.com[^>]*><\/script>/,'') // the directory is a listing: no ads
 .replace(/<!-- GUIDES START -->[\s\S]*?<!-- GUIDES END -->/,'')
 .replace('</main>',`${guideSection}</main>`)
 .replace(/<title>[\s\S]*?<\/title>/,'<title>Company directory: 1,000 tech employers and INR salary examples — WILSY</title>')
 .replace(/<meta name="description"[^>]*>/,`<meta name="description" content="Explore 1,000 tech employers, salary estimates in INR, and direct company career links. Find your next move with WILSY.">`)
 .replace(/<meta name="keywords"[^>]*>\s*/,'')
 .replace(/<meta property="(?:og|twitter):(?:title|description|image|card)"[^>]*>\s*/g,'')
 .replace(/<link rel="preconnect"[^>]*>\s*/g,'')
 .replace(/<link href="https:\/\/fonts.googleapis.com[^>]*>/,'<link rel="stylesheet" href="/assets/fonts/fonts.css">')
 .replace('</head>',`<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png"><link rel="manifest" href="/assets/site.webmanifest"><link rel="stylesheet" href="/css/editorial.css"><link rel="stylesheet" href="/css/polish.css"><link rel="stylesheet" href="/css/refined.css"><link rel="stylesheet" href="/css/tokens.css"><link rel="stylesheet" href="/css/electric.css"><link rel="stylesheet" href="/css/shell.css"><link rel="stylesheet" href="/css/premium.css"><link rel="stylesheet" href="/css/account.css"><link rel="stylesheet" href="/css/features.css"><script src="/js/site.js" defer></script><script type="module" src="/js/account.js"></script><meta name="google-adsense-account" content="${site.publisher}"><meta property="og:title" content="Company directory: 1,000 tech employers and INR salary examples — WILSY"><meta property="og:description" content="Explore 1,000 technology employers, salary examples, and career links."><meta property="og:site_name" content="WILSY"><meta property="og:locale" content="en_IN"><meta property="og:image" content="${site.origin}/assets/og-default.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="WILSY: find the work that moves you forward."><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${site.origin}/assets/og-default.png">${jsonld({'@context':'https://schema.org','@type':'WebSite',name:'WILSY',url:site.origin})}</head>`)
 .replace('<head>', "<head><script>try{if(localStorage.getItem('theme')==='dark')document.documentElement.classList.add('dark-theme')}catch{}</script>")
 .replace('<body>','<body class="has-hero companies-page">')
 .replace(/<div class="promo-card"[\s\S]*?<\/div>/,`<div class="reading-card"><p class="eyebrow">FROM THE BOOKSHELF</p><h3>Cracking the Coding Interview</h3><p>A practice resource to explore alongside the requirements of your target role.</p><span class="affiliate-label">Affiliate link</span><a href="${site.affiliateUrl}" target="_blank" rel="sponsored noopener noreferrer">View book on Amazon</a><p class="affiliate-note">As an Amazon Associate I earn from qualifying purchases.</p><a class="disclosure-link" href="/disclosure">How recommendations support WILSY</a></div>`)
 .replace('INR · annual salary','₹ INR · annual estimate')
 .replace('<h2 id="directory-title">','<h2 id="directory-title" tabindex="-1">')
 .replace('Published pay for an example role. Equity and bonuses are separate unless stated. Open a company for the source and location.',`Pay is shown in INR estimates using the reference rate dated ${fx.date}. Overseas pay is not an Indian offer. <a href="/methodology">Pay & conversion methodology</a>`)
 .replace(/<dialog id="(?:guide|company)-dialog"[\s\S]*?<\/dialog>/g,'')
 .replace('A starting point for every ambition','Pay tiers · INR estimates')
 .replace(/data-guide/g,'data-pay-guide')
 .replace('</section>\n  </main>','</section>\n  </main>')
 .replace('<noscript><div class="noscript">Enable JavaScript to search the directory, or <a href="/data/companies.json">download the company data</a>.</div></noscript>','<noscript><div class="noscript">Use the <a href="/companies/all">A–Z company directory</a> to explore every profile without JavaScript.</div></noscript>');
home=home.replace('<div class="directory-heading">','<div class="directory-heading">').replace('Find the team that feels like your next chapter.','Find your next chapter. <a class="inline-directory-link" href="/companies/all">Browse all A–Z</a>');
home=home.replace(/<div class="intro-copy">[\s\S]*?<\/div>/,'<div class="intro-copy"><p class="eyebrow"><span></span> YOUR NEXT MOVE, MADE CLEARER</p><h1 id="page-title">Your next move.<br><span>Made clearer.</span></h1><p class="intro-description">Find your next role, build at a hackathon, or explore 1,000 technology employers. Real sources, pay in rupees, and a direct path to your next opportunity.</p><div class="hero-actions"><a class="primary-button" href="/jobs">Find your next role <span></span></a><a class="secondary-button" href="#companies">Explore companies</a></div></div>');
home=home.replace('<section class="tier-section"', '<section class="platform-paths" aria-label="Explore WILSY"><a class="platform-path" href="/jobs"><div><h2>Find your next role</h2><p>Live jobs. Direct applications.</p></div></a><a class="platform-path" href="/hackathons"><div><h2>Build at a hackathon</h2><p>Real challenges. Clear prizes.</p></div></a><a class="platform-path" href="#companies"><div><h2>Explore the companies</h2><p>1,000 employers. More context.</p></div></a></section><section class="tier-section"');
const previewCompanies=['google','apple','microsoft','amazon','nvidia','openai'].map(id=>companies.find(c=>c.id===id)).filter(Boolean);
home=home.replace(/<aside class="intro-note"[^>]*>[\s\S]*?<\/aside>/, `<aside class="intro-note employer-preview" aria-label="Explore company profiles"><div class="note-top"><span class="note-label">THE WILSY COLLECTION</span></div><div class="employer-preview-heading"><strong>1,000</strong><span>companies.<br>A world of possibilities.</span></div><div class="employer-preview-grid">${previewCompanies.map(c=>`<a href="${pageUrl(c)}"><img src="/${e(c.logo)}" width="30" height="30" alt=""><span>${e(c.name)}</span></a>`).join('')}</div><a class="employer-preview-link" href="#companies">Explore the full collection </a></aside>`);
home=home.replace(/(<link rel="canonical" href=")[^"]+/, '$1'+site.origin+'/companies')
 .replace(/(<meta property="(?:og|twitter):url" content=")[^"]+/g, '$1'+site.origin+'/companies');
await write('/companies',home);
const snapshot = await loadHomeSnapshot();
const jobsMeta={title:'Find your next opportunity',description:'Discover current jobs with direct application links. Filter roles, internships, work arrangements, experience, skills and disclosed salaries on Wilsy Jobs.',active:'jobs',body:jobsPage({snapshot,companies,fx})};
await write('/',documentPage({ads:false,title:'Find the work that moves you forward',description:'Source-linked jobs, 1,000 company profiles, government exams, hackathons, DSA preparation and INR salary context. Discover your next move with WILSY.',active:'home',route:'/',body:homePage({snapshot,companies,fx,guides,dsaStats:dsaProject.stats,dsaTopics:dsaProject.data.categories.map(c=>({name:c.name,count:dsaProject.patterns.filter(p=>p.category===c.name).length})),exams:JSON.parse(await fs.readFile('data/government-exams.json','utf8')).exams}),structured:{'@context':'https://schema.org','@graph':[{'@type':'WebSite',name:'WILSY',url:site.origin+'/'},{'@type':'FAQPage',mainEntity:HOME_FAQ.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}]}}));
// /jobs is now the canonical full workspace; old root queries are forwarded client-side.
await write('/jobs',documentPage({...jobsMeta,route:'/jobs',ads:false}));
// Tools: application tracker, salary explorer and in-hand salary calculator.
// /sign-in: the account card as its own page (account.js fills #sign-in-app). Not in search or the sitemap.
await write('/sign-in',documentPage({hero:false,title:'Sign in',description:'Sign in to WILSY with your email, Google or GitHub to keep saved jobs, hackathons and searches on every device.',route:'/sign-in',noindex:true,ads:false,body:`<main id="main-content" class="signin-page"><div id="sign-in-app" class="signin-app"><noscript><div class="account-panel"><h1>Sign in</h1><p>Turn on JavaScript to sign in to WILSY.</p></div></noscript></div></main>`}),false);
await write('/tracker',documentPage({title:'Application tracker',description:'Track your job applications from saved to offer: move roles between stages, keep notes and download a spreadsheet. Free, and it stays on your device.',route:'/tracker',active:'tracker',ads:false,body:trackerBody({fx})}));
await write('/salaries',documentPage({title:'Salary explorer: what 1,000 tech companies pay',description:'Compare published pay at 1,000 technology companies as INR estimates. Filter by role, sector, stage and remote, and see how pay is spread.',route:'/salaries',active:'salaries',body:salariesBody({companies,fx})}));
await write('/salary-calculator',documentPage({title:'In-hand salary calculator (FY 2026-27, new regime)',description:'Work out your monthly in-hand salary from CTC under the new tax regime: PF, professional tax, income tax, rebate up to ₹12 lakh and cess.',route:'/salary-calculator',active:'salary-calculator',body:calculatorBody()}));
await write('/offer-compare',documentPage({title:'Compare job offers: which pays more in hand?',description:'Compare two or three job offers side by side: monthly in-hand pay, first-year cash with the joining bonus, income tax and equity, under the FY 2026-27 new regime.',route:'/offer-compare',active:'offer-compare',ads:false,body:offerBody()}));
await write('/tools',documentPage({title:'Free career tools',description:'Free tools for your job search: resume builder, interview answers, application tracker, deadlines calendar, typing test, job scam check, and salary, government pay, EPF, CGPA, experience, notice period, settlement, gratuity and age calculators.',route:'/tools',active:'tools',ads:false,body:toolsBody()}));
{
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const listOf=async file=>{const d=JSON.parse(await fs.readFile(file,'utf8'));return d.jobs||d.items||d.programs||[];};
  const deadlineItems=staticDeadlines({government:await listOf('data/government-jobs.json'),scholarships:await listOf(curatedSections.scholarships.file),research:await listOf(curatedSections.research.file)});
  await write('/notice-period-calculator',documentPage({title:'Notice period calculator: your last working day',description:'Work out your last working day from your resignation date and notice period, how early you need to be released to join a new job, and what a notice buyout costs.',route:'/notice-period-calculator',active:'notice-period-calculator',body:noticeBody({today})}));
  await write('/career-letters',documentPage({title:'Resignation letter and offer email templates',description:'Free resignation letter, early release request, offer acceptance, salary negotiation, joining date and follow-up emails. Fill in a few details, then copy, email or save as PDF.',route:'/career-letters',active:'career-letters',ads:false,body:lettersBody()}));
  await write('/resume-builder',documentPage({title:'Free resume builder: one-page resume to PDF',description:'Build a clean one-page resume in your browser and save it as a PDF, with checks for common mistakes. Free, no sign-up, nothing uploaded.',route:'/resume-builder',active:'resume-builder',ads:false,body:resumeBuilderBody()}));
  await write('/deadlines',documentPage({title:'Deadlines calendar: hackathons, scholarships and exams',description:'Every upcoming last date in one list: hackathons, competitions, government jobs, scholarships and research internships, soonest first, with calendar reminders.',route:'/deadlines',active:'deadlines',body:deadlinesBody({items:deadlineItems})}));
  await write('/age-calculator',documentPage({title:'Age calculator for government jobs: age on the cut-off date',description:'Work out your exact age on a notice’s cut-off date, the birth dates that qualify and your upper age limit with OBC, SC, ST and PwBD relaxations, the way UPSC and SSC count it.',route:'/age-calculator',active:'age-calculator',body:ageBody({today})}));
  await write('/typing-test',documentPage({title:'Typing speed test: words a minute and accuracy',description:'Free typing test with original passages: your speed in words a minute, accuracy and key depressions an hour, compared with SSC typing test speeds. One to 15 minutes.',route:'/typing-test',active:'typing-test',ads:false,body:typingBody()}));
  await write('/full-and-final-settlement',documentPage({title:'Full and final settlement calculator',description:'Estimate your full and final settlement: salary still owed, leave encashment, gratuity, bonus and notice recovery, and the dates they are due under the labour codes.',route:'/full-and-final-settlement',active:'full-and-final-settlement',body:settlementBody({today})}));
  await write('/interview-answers',documentPage({title:'Interview questions and answers: build yours',description:'Prepare answers to the 15 most common interview questions, from “Tell me about yourself” to salary expectations, with example answers, tips and a practice timer.',route:'/interview-answers',active:'interview-answers',ads:true,body:interviewBody()}));
  await write('/government-salary-calculator',documentPage({title:'Government salary calculator: 7th Pay Commission in-hand pay',description:'In-hand pay for central government jobs by pay level: basic pay, DA at 63%, HRA, transport allowance, NPS, CGHS and tax, for SSC, UPSC and other posts. Free, in your browser.',route:'/government-salary-calculator',active:'government-salary-calculator',body:govPayBody()}));
  await write('/epf-calculator',documentPage({title:'EPF calculator: your PF balance at retirement',description:'See your EPF balance at retirement at 8.25% interest, with the ₹25,000 wage ceiling, your employer’s share and the pension scheme (EPS) split. Free, in your browser.',route:'/epf-calculator',active:'epf-calculator',body:epfBody()}));
  await write('/cgpa-calculator',documentPage({title:'CGPA to percentage calculator, with SGPA to CGPA',description:'Convert CGPA to percentage with the CBSE (× 9.5), AICTE ((CGPA − 0.75) × 10) or your university’s formula, work out your CGPA from semester SGPAs and the SGPA you need.',route:'/cgpa-calculator',active:'cgpa-calculator',body:cgpaBody()}));
  await write('/experience-calculator',documentPage({title:'Work experience calculator: total years and months',description:'Add your jobs to get your total work experience in years and months as on any date, with overlapping jobs counted once and the gaps between them listed.',route:'/experience-calculator',active:'experience-calculator',body:experienceBody({today})}));
}
// /feature-job: employers pay ₹999 through Razorpay to feature a job for 30 days (js/feature-job.js, api/pay/*). Not in search results.
await write('/feature-job',documentPage({title:'Feature a job',description:'Feature one of your live WILSY jobs at the top of search for 30 days.',route:'/feature-job',active:'feature-job',noindex:true,body:featureJobBody(site.email)}),false);
await write('/copy-check',documentPage({title:'Copy check: did your resume or cover letter copy the job posting?',description:'Paste a job posting and your resume or cover letter to see the lines you copied word for word, the posting’s informal words you picked up, and the keywords you kept. Free, and private.',route:'/copy-check',active:'copy-check',body:copyBody()}));
await write('/apply-kit',documentPage({title:'Apply kit: cover letter draft, keywords and interview questions for one job',description:'Paste a job posting and your resume: see your fit, get a cover-letter draft built only from your own resume lines, the keywords to keep and the interview questions to expect. Free, and private.',route:'/apply-kit',active:'apply-kit',body:applyKitBody()}));
await write('/scam-check',documentPage({title:'Job scam check: is this job offer real?',description:'Paste a job offer, WhatsApp message or email to check it for the warning signs of job scams: fees, task scams, OTP requests, fake company emails. Free, and private.',route:'/scam-check',active:'scam-check',ads:true,body:scamBody()}));
await write('/salary-hike-calculator',documentPage({title:'Salary hike calculator: what a raise adds in hand',description:'See how much a salary hike adds to your monthly in-hand pay after tax and PF (FY 2026-27, new regime), and the hike you need for a target take-home.',route:'/salary-hike-calculator',active:'salary-hike-calculator',body:hikeBody()}));
await write('/gratuity-calculator',documentPage({title:'Gratuity calculator (labour codes 2025)',description:'Work out your gratuity: 15/26 of monthly basic and DA for each year of service, the five-year and fixed-term rules, the ₹20 lakh cap and tax under the labour codes.',route:'/gratuity-calculator',active:'gratuity-calculator',body:gratuityBody({today:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())})}));
await write('/embed',documentPage({title:'Free jobs widget for your website',description:'Show the newest internships and jobs on your college, placement-cell or community website with two lines of code. Always up to date, no cookies, free.',route:'/embed',active:'embed',ads:false,body:embedBody()}));
await write('/resume-match',documentPage({title:'Resume match: check your resume against a job',description:'Paste your resume and a job description to see which skills you show and which are missing. Runs in your browser; your resume is never uploaded.',route:'/resume-match',active:'resume-match',ads:false,body:resumeBody()}));
await write('/my-wilsy',documentPage({title:'My WILSY: jobs that fit your skills',description:'Add your skills, degree and experience to see your best matches among live jobs, the jobs you qualify for, the skills to learn next with a free 30-day plan, and the companies hiring for your skills.',route:'/my-wilsy',active:'my-wilsy',ads:false,body:myWilsyBody()}));

// Landing pages (/jobs/<slug>) and static job pages (/jobs/<id>-<slug>). Live deploys read the public
// search; offline builds have no landing data, so those pages are noindex and stay out of the sitemap.
{
  const now = Date.now();
  const live = process.env.WILSY_REFRESH_JOBS === '1' ? await fetchLandingJobs().catch(()=>new Map()) : new Map();
  const landing = landingPages.map(page=>{const data=live.get(page.slug);return {page,total:data?data.total:null,jobs:(data?.jobs||[]).filter(job=>publishable(job,now))};});
  const jobs = new Map(), landingOf = new Map();
  for(const {page,jobs:list} of landing) for(const job of list) if(pageWorthy(job,now)&&!jobs.has(String(job.id))){jobs.set(String(job.id),job);landingOf.set(String(job.id),page);}
  for(const job of [...snapshot.jobs,...(snapshot.feed||[])]) if(pageWorthy(job,now)&&!jobs.has(String(job.id)))jobs.set(String(job.id),job);
  const pages = new Set(jobs.keys()), context = {companies,fx,now,pages,updatedAt:snapshot.updatedAt};
  for(const {page,total,jobs:list} of landing){
    const route = landingUrl(page), indexable = list.length > 0;
    await write(route,documentPage({title:page.title,description:page.description,route,active:'jobs-landing',noindex:!indexable,ads:false,body:landingBody(page,{...context,jobs:list,total}),
      structured:indexable?{'@context':'https://schema.org','@type':'ItemList',name:page.title,itemListElement:list.map((job,i)=>({'@type':'ListItem',position:i+1,url:site.origin+jobPath(job)}))}:undefined}),indexable);
  }
  const all = [...jobs.values()];
  for(const job of all){
    const page = landingOf.get(String(job.id));
    const pool = page ? landing.find(l=>l.page===page).jobs : all;
    const similar = pool.filter(j=>pages.has(String(j.id))).filter(j=>String(j.id)!==String(job.id)).slice(0,4);
    await write(jobPath(job),documentPage(jobPageOptions(job,{...context,similar,landing:page})));
  }
  console.log(`Built ${landing.filter(l=>l.jobs.length).length}/${landing.length} landing pages with live jobs and ${all.length} job pages.`);
}
await write('/dsa',documentPage({title:'DSA roadmap — patterns, practice & progress',description:`Explore ${dsaProject.stats.patterns} DSA patterns across ${dsaProject.stats.categories} topics with an interactive mind-map, Python templates and browser-saved progress.`,route:'/dsa',active:'dsa',ads:false,body:dsaPage(dsaProject)}));
await writeDsaAssets(out,dsaProject);
await write('/hackathons',documentPage({title:'Hackathons & challenges',description:'Explore verified hackathons with eligibility, dates, prize breakdowns and official registration links. Save your next challenge on WILSY.',route:'/hackathons',active:'hackathons',body:hackathonsPage}));
await write('/competitions',documentPage({title:'Competitions & case challenges',description:'Free-to-enter case competitions, innovation challenges and quizzes for Indian students, with prizes, eligibility and registration deadlines from each listing.',route:'/competitions',active:'competitions',body:competitionsPage}));
await write('/events',documentPage({title:'Free workshops, webinars & events',description:'Free workshops, webinars and conferences for Indian students and early-career professionals, from colleges, tech fests and companies, with dates and registration links.',route:'/events',active:'events',body:eventsPage}));
await write('/free-courses',documentPage({title:'Free online courses: NPTEL and Microsoft Learn',description:'Search free NPTEL courses from IITs and IISc and Microsoft Learn learning paths by topic: AI, data, programming, cloud, electronics, core engineering and more.',route:'/free-courses',active:'courses',body:coursesPage}));
// No ads here: Codeforces’ terms forbid commercialising its material, so the contest calendar stays ad-free.
await write('/contests',documentPage({title:'Coding contests calendar',description:'Upcoming Codeforces and AtCoder contests in your time zone, with length, rated range and a calendar file for each round.',route:'/contests',active:'contests',ads:false,body:contestsPage}));
// Hand-curated sections (Open-source programs, Research internships, Scholarships): a listing page and
// one page per entry, from data/*.json files kept up to date from official pages.
for(const cfg of Object.values(curatedSections)) {
  const data=JSON.parse(await fs.readFile(cfg.file,'utf8'));
  await write(cfg.path,documentPage({title:cfg.title,description:cfg.description,route:cfg.path,active:cfg.key,body:curatedListing(cfg,data)}));
  for(const p of curatedEntries(data)) {
    await write(`${cfg.path}/${p.slug}`,documentPage({title:cfg.pageTitle(p),description:cfg.pageDescription(p),route:`${cfg.path}/${p.slug}`,active:cfg.key,body:`<main id="main-content" class="editorial-shell">${breadcrumb(p.name,{url:cfg.path,label:cfg.label})}${hero(cfg.articleEyebrow,p.name,p.summary)}<div class="article-layout"><aside class="article-aside"><p class="eyebrow">${e(p.organizer.toUpperCase())}</p><p>Reviewed ${e(data.reviewed_at)}</p><a href="${cfg.path}">All ${e(cfg.label.toLowerCase())}</a>${cfg.asideLinks.map(([url,text])=>`<a href="${url}">${e(text)}</a>`).join('')}</aside><article class="prose">${curatedArticle(cfg,p)}</article></div></main>`}));
  }
}
await write('/government-jobs',documentPage({title:'India government jobs',description:'Browse a dated, source-first snapshot of active India government-job notices with official links, dates, pay bands and eligibility guidance.',route:'/government-jobs',active:'government-jobs',ads:true,body:governmentJobsPage}));

for(const p of [...policyPages(site.email),...paymentPolicyPages(site.email)]) {
  if(p.slug==='privacy')p.body+='<h2>DSA learning progress</h2><p>The DSA roadmap stores completed pattern IDs in this browser. Clearing site storage removes that device’s progress. Optional cloud sign-in, when configured, sends your email and authentication details directly to the separate DSA Supabase project and synchronises pattern IDs with your account. Guest progress is not automatically uploaded, and account caches are kept separate. The job search does not use DSA accounts. Practice links open external learning platforms, whose privacy policies apply.</p>';
  await write('/'+p.slug,documentPage({title:p.seoTitle||p.title,description:p.description,route:'/'+p.slug,active:p.slug==='about'?'about':'',ads:p.slug==='about',body:`<main id="main-content" class="editorial-shell">${breadcrumb(p.slug==='about'?'About WILSY':p.title)}${hero(p.eyebrow,p.title,p.slug==='contact'?'Questions, corrections, and ideas are welcome.':'Independent information. Clear expectations.')}<div class="article-layout"><aside class="article-aside"><p class="eyebrow">WILSY / ${p.slug.toUpperCase()}</p><p>Updated ${p.updatedAt||'13 Sep 2026'}</p><a href="/contact">Questions? Get in touch</a></aside><article class="prose">${p.body}</article></div></main>`}));
}
// Employer and campus programme pages (requests by email; nothing is stored on the site).
for(const p of programPages(site.email,snapshot?.stats)) {
  await write('/'+p.slug,documentPage({title:p.seoTitle,description:p.description,route:'/'+p.slug,body:`<main id="main-content" class="editorial-shell">${breadcrumb(p.seoTitle)}${hero(p.eyebrow,p.title,p.subtitle)}<div class="article-layout"><aside class="article-aside"><p class="eyebrow">WILSY / ${p.slug.toUpperCase()}</p><p>Updated ${p.updatedAt}</p><a href="/about#how-listings-are-collected">How listings are collected</a><a href="/contact">Questions? Get in touch</a></aside><article class="prose">${p.body}</article></div></main>`}));
}

const methodology = `<p class="article-lead">A salary is most useful when you know its source, role, location, and limits. Here is exactly how WILSY organises its data.</p><h2 id="collection">The 1,000-company collection</h2><p>The directory combines 11 selected technology employers with 989 active or public companies from the YC ecosystem that have a full-time role with published annual USD pay. The YC selection prioritises its top-company designation and reported team size. Duplicate companies are removed.</p><p>This is a curated collection, not a ranking of the world’s 1,000 largest or best employers. Coverage is concentrated in the United States and YC startups; it is not a balanced sample of every country or job family.</p><h2 id="salary">One company, one example role</h2><p>Engineering roles are preferred. If several eligible engineering roles have salary ranges, we select the middle range after sorting their midpoints. Other role families are used when needed and are labelled. Internships, contract positions, and hourly or monthly pay are excluded. The salary data is a snapshot retrieved on ${data.updatedAt}; source publication and update dates vary.</p><p>Base salary is identified only when the employer describes it as base pay. Other ranges are labelled advertised salary or estimated base salary as appropriate. Bonus, commission, and stock are not assigned an invented value or added to the range. Employer-maintained sources are linked from each company profile.</p><h2 id="tiers">Pay tiers are browsing bands</h2><div class="table-scroll"><table><thead><tr><th>Band</th><th>Example INR salary midpoint (estimated)</th></tr></thead><tbody><tr><td>Tier 1</td><td>${inr(200000,fx.rate)} and above</td></tr><tr><td>Tier 2</td><td>${inr(150000,fx.rate)} to below ${inr(200000,fx.rate)}</td></tr><tr><td>Tier 3</td><td>${inr(100000,fx.rate)} to below ${inr(150000,fx.rate)}</td></tr><tr><td>Tier 4</td><td>Below ${inr(100000,fx.rate)}</td></tr></tbody></table></div><p>A tier does not measure company quality, interview difficulty, or suitability. It does not control for seniority or geography. Ad revenue and affiliate links do not affect tiers.</p><h2 id="conversion">How we show INR estimates</h2><p>Salary displays use Indian rupees. USD source amounts are converted using a dated reference rate: <strong>1 USD = ₹${fx.rate}</strong>, dated <strong>${fx.date}</strong>, supplied by the ${external(fx.source,'European Central Bank via Frankfurter')}.</p><p>The rate is stored with this snapshot; it does not update while you browse. INR amounts are rounded to lakhs (L) or crores (Cr). The estimate is not a salary offered in India, a tax calculation, a cost-of-living adjustment, or a bank quote. The original source values remain stored for accuracy. Tiers keep the same membership while their displayed boundaries use rounded INR equivalents.</p><h2 id="links">Careers and source links</h2><p>Where a careers destination was found on a company’s website, WILSY links to it. Otherwise, we link to the employer’s recruiting page on Y Combinator and label the destination “YC careers.” Company profiles and source listings can become outdated or unavailable; WILSY does not claim that every role remains open.</p><h2 id="sources">Sources and corrections</h2><p>Public employer career pages supply the featured salary examples. YC profiles and advertised role information were retrieved through the ${external('https://devasheeshg.github.io/yc-api/','YC directory data mirror')}. Company logos come from public employer assets, YC profiles, and brand icon collections. Original source URLs are retained in the ${external('/data/companies.json','data snapshot')}.</p><p>To report an error, email <a href="mailto:${site.email}">${site.email}</a> with the company name, affected URL, and replacement employer source. A directory page is not a job posting or an employment guarantee.</p>`;
await write('/methodology',documentPage({title:'How our salary data works',description:'WILSY’s company selection, salary sources, pay tiers, dated INR conversion, and corrections process.',route:'/methodology',ads:true,body:`<main id="main-content" class="editorial-shell">${breadcrumb('Sources & methodology')}${hero('BEHIND THE NUMBERS','Context is part of the package.','Understand the salary, its source, and what it does—and doesn’t—tell you.')}<div class="article-layout"><aside class="article-aside"><p class="eyebrow">IN THIS GUIDE</p><a href="#collection">Company selection</a><a href="#salary">Salary examples</a><a href="#tiers">Pay tiers</a><a href="#conversion">INR conversion</a><a href="#sources">Sources & corrections</a></aside><article class="prose">${methodology}</article></div></main>`}));
await write('/guides',documentPage({title:'Career guides',description:'Practical guides for students and freshers: spotting fake job offers, writing a fresher resume, understanding CTC, off-campus hiring, interviews, government job notices, internships, hackathons and more.',route:'/guides',active:'guides',ads:true,body:`<main id="main-content" class="editorial-shell">${breadcrumb('Career guides')}${hero('THE NEXT MOVE','Find direction before your next decision.','Practical reading for a more thoughtful company search.')}<div class="guide-card-grid standalone-guides">${guides.map(guideCard).join('')}</div><div class="editorial-cta"><div><p class="eyebrow">PUT IT INTO PRACTICE</p><h2>Your next company is worth exploring.</h2></div><a class="primary-button" href="/companies#companies">Explore the directory</a></div></main>`}));
for(const g of guides){
  const route='/guides/'+g.slug;
  await write(route,documentPage({title:g.title,description:g.description,route,type:'article',active:'guides',ads:true,structured:{'@context':'https://schema.org','@type':'Article',headline:g.title,description:g.description,datePublished:site.updatedAt,dateModified:site.updatedAt,author:{'@type':'Organization',name:'WILSY',url:site.origin+'/about'},mainEntityOfPage:site.origin+route},body:`<main id="main-content" class="editorial-shell">${breadcrumb(g.title,{url:'/guides',label:'Career guides'})}${hero(g.category,g.title,g.description)}<div class="article-layout"><aside class="article-aside"><p class="eyebrow">${g.minutes} MIN READ</p><p>By WILSY<br>${g.published||'13 Sep 2026'}</p>${g.sections.map((s,i)=>`<a href="#section-${i+1}">${e(s[0])}</a>`).join('')}</aside><article class="prose">${g.sections.map((s,i)=>`<section id="section-${i+1}"><h2>${e(s[0])}</h2>${usdTextToInr(s[1],fx.rate)}</section>`).join('')}<div class="quiet-callout">Read <a href="/methodology">how WILSY selects salary examples</a> before using a pay tier to compare employers.</div><a class="primary-button" href="/companies#companies">Explore companies</a></article></div></main>`}));
}

// Every live job, read once at deploy time (live builds only): the job sitemap and company open roles.
const liveJobs = process.env.WILSY_REFRESH_JOBS === '1' ? await fetchAllLiveJobs().catch(error=>{console.warn('Live job pass unavailable: '+error.message);return null;}) : null;
const companyRoles = liveJobs ? rolesByCompany(liveJobs.jobs,companies) : new Map();
// Hiring trends and the RSS feed come from the same live pass; without it the feed uses the dated snapshot.
const trends = liveJobs ? hiringTrends(liveJobs.jobs,{companies,asOf:liveJobs.asOf}) : null;
// Skill pages: one per skill with enough live jobs (live builds only); /skills explains itself without them.
const skills = liveJobs ? skillStats(liveJobs.jobs,{companies}) : [];
const skillNames = new Set(skills.map(s=>s.name));
await write('/skills',documentPage({title:'Skills in demand: jobs by skill',description:skills.length?`How many of ${liveJobs.jobs.length.toLocaleString('en-IN')} live jobs mention each of ${skills.length} skills, from Python and SQL to LLMs, with who is hiring and the newest roles.`:'Live jobs and employers for each skill, counted from the jobs WILSY tracks.',route:'/skills',active:'skills',noindex:!skills.length,body:skillsIndexBody(skills,{total:liveJobs?.jobs.length||0,asOf:liveJobs?.asOf})}),!!skills.length);
for(const s of skills) await write('/skills/'+s.slug,documentPage({title:`${s.name} jobs: who’s hiring now`,description:`${s.total.toLocaleString('en-IN')} live jobs mention ${s.name}, at ${s.companies.toLocaleString('en-IN')} employers. See who is hiring, the skills that come with it and the newest roles.`,route:'/skills/'+s.slug,active:'skills',ads:false,body:skillBody(s,{origin:site.origin,asOf:liveJobs.asOf,names:skillNames}),structured:skillStructured(s,site.origin)}));
if(skills.length) console.log(`Built ${skills.length} skill pages.`);
await write('/certifications',documentPage({title:'Certification tracker',description:'Track the certifications you plan, are studying for and have earned, with target dates and expiry reminders, kept in your browser. Links to official certification pages.',route:'/certifications',active:'certifications',ads:false,body:certsBody(CERT_CATALOG,{skillCounts:new Map(skills.map(s=>[s.name,s.total]))})}));
const startupList = liveJobs ? startupJobs(liveJobs.jobs,companies) : [], globalList = liveJobs ? globalJobs(liveJobs.jobs) : [];
await write('/startup-jobs',documentPage({title:'Startup jobs: who is hiring now',description:'Live roles at startups in the WILSY directory, from their own job boards: newest roles, startups hiring most, skills asked for and remote share.',route:'/startup-jobs',active:'jobs',noindex:!startupList.length,body:startupJobsBody(startupList.length?listStats(startupList,{companies}):null,{asOf:liveJobs?.asOf,startups:companies.filter(c=>c.stage==='Startup').length,skillPages:skillNames})}));
await write('/global-jobs',documentPage({title:'Remote and global jobs',description:'Fully remote roles and jobs outside India from employers’ own career sites: countries hiring most, employers, skills and the newest roles.',route:'/global-jobs',active:'jobs',noindex:!globalList.length,body:globalJobsBody(globalList.length?listStats(globalList,{companies}):null,{asOf:liveJobs?.asOf,skillPages:skillNames})}));
await write('/hiring-trends',documentPage({title:'Hiring trends: what’s hiring right now',description:trends?`${trends.total.toLocaleString('en-IN')} live jobs at ${trends.companies.toLocaleString('en-IN')} employers: the most-requested skills, the companies hiring most, remote share and where in India the jobs are.`:'What is hiring right now: skills in demand, companies hiring and remote share, counted from live jobs.',route:'/hiring-trends',active:'hiring-trends',noindex:!trends,body:trendsBody(trends,{origin:site.origin,skillPages:skillNames})}),!!trends);
await fs.writeFile(path.join(out,'feed.xml'),jobFeed(liveJobs?.jobs||snapshot.jobs||[],{origin:site.origin}));
const rolesNow = Date.now();
const signalsDate = liveJobs?.asOf ? new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(liveJobs.asOf)) : '';
for(const c of companies){
  if(!/^[a-zA-Z0-9-]+$/.test(c.id)) throw new Error('Unexpected company slug: '+c.id);
  const s=c.sample;
  const roleFamilies=[...new Set([s.role,...c.jobs.map(j=>j.role)].filter(Boolean))];
  const related=companies.filter(x=>x.id!==c.id&&x.sector===c.sector).slice(0,3);
  let body=`<script type="module" src="/js/company-jobs.js"></script><main id="main-content" class="profile-shell">${breadcrumb(c.name,{url:'/companies',label:'Companies'})}<section class="profile-hero"><div class="profile-logo"><img src="/${e(c.logo)}" alt="${e(c.name)} logo" width="72" height="72"></div><div class="profile-hero-copy"><div class="profile-overline"><span>${e(c.sector)}</span><span>•</span><span>${e(c.stage)}</span></div><h1>${e(c.name)}</h1><p>${e(c.description)}</p></div><div class="profile-hero-actions"><a class="profile-live-jobs" href="/?company=${encodeURIComponent(c.name)}">View current jobs</a>${external(c.careers,c.careersHost==='Company jobs on YC'?'Company jobs on YC':'Visit company careers','primary-button')}<span>Apply with the employer</span></div></section><div class="profile-layout"><div class="profile-main"><section class="company-open-roles" data-company="${e(c.name)}" aria-labelledby="open-roles-title" hidden><div class="company-open-roles-head"><div><p class="eyebrow">HIRING NOW</p><h2 id="open-roles-title">Open roles at ${e(c.name)}</h2></div><span data-count></span></div><ul></ul><a class="company-open-roles-all" data-all href="/jobs?company=${encodeURIComponent(c.name)}">See all ${e(c.name)} jobs</a></section><section class="profile-pay-panel"><div class="profile-pay-top"><p class="eyebrow">${e(c.payKind.toUpperCase())} · EXAMPLE ROLE</p><span class="tier-badge tier-${c.tier}">Tier ${c.tier}</span></div><p class="profile-inr">${money(c.salary)}<span>/ year · INR estimate</span></p><h2>${e(usdTextToInr(s.title,fx.rate))}</h2><dl class="profile-facts"><div><dt>Role location</dt><dd>${e(s.location)}</dd></div><div><dt>Experience</dt><dd>${e(s.experience)}</dd></div><div><dt>Equity</dt><dd>${e(usdTextToInr(s.equity,fx.rate))}</dd></div><div><dt>Bonus / sign-on</dt><dd>${e(usdTextToInr(s.bonus,fx.rate))}</dd></div></dl><div class="profile-source">${external(s.source,'Open the salary source')}<span>Snapshot ${e(c.checkedAt)}</span></div><p class="conversion-note">Converted INR estimate · reference rate dated ${fx.date}. An estimate of overseas pay, not an Indian salary offer. <a href="/methodology#conversion">How it works</a></p></section><section class="prose profile-prose"><h2>About ${e(c.name)}</h2><p>${e(c.name)} is included in WILSY’s ${e(c.sector.toLowerCase())} collection. Its company profile lists ${e(c.location)} as its location${c.location.includes(';')?'s':''}. The directory categorises it as ${c.stage==='Established'?'an established employer':c.stage==='Growth'?'a growth-stage employer':'a startup'} using available profile information.</p><p>The salary example here is for ${e(usdTextToInr(s.title,fx.rate))}. It is useful for researching that role and market, but does not describe pay for every employee at ${e(c.name)}. Read the role’s experience and location requirements in the source before comparing it with another company.</p><h2>Role areas in this snapshot</h2><p>The sampled published roles cover ${e(roleFamilies.join(', '))}. ${c.tags.length?`The company profile also includes these focus tags: ${e(c.tags.join(', '))}. `:''}These describe the available snapshot, not an exhaustive list of departments or current vacancies.</p>${c.jobs.length>1?`<h2>More salary examples</h2><div class="salary-example-list">${c.jobs.filter(j=>j.source!==s.source).map(j=>`<div class="salary-example"><h3>${external(j.source,e(usdTextToInr(j.title,fx.rate)))}</h3><p>${money(j.salary)} / year · INR estimate</p><small>${e(j.location)}</small></div>`).join('')}</div>`:''}<h2>Before you apply</h2><p>Open ${c.careersHost==='Company jobs on YC'?'the employer-maintained YC recruiting page':'the company’s careers page'} to check current openings. Confirm work authorisation, remote-location restrictions, seniority, and the employment type. A role may have closed since this snapshot; the careers hub is the place to look for alternatives.</p><p>WILSY does not collect applications. The employer or its recruiting platform handles your application and any personal information you choose to provide.</p></section></div><aside class="profile-sidebar"><div class="research-card"><p class="eyebrow">YOUR NEXT STEP</p><h2>Get the full picture.</h2><p>A great move starts with the right context.</p>${external(c.careers,c.careersHost==='Company jobs on YC'?'Explore YC careers':'Explore company careers')}${external(c.website,'Company website')}${external(c.source,'Company / salary source')}<a href="/methodology">Understand the pay tier</a></div><div class="correction-card"><p class="eyebrow">KEEP IT ACCURATE</p><h3>Something changed?</h3><p>Help us update an outdated salary or career link.</p><a href="mailto:${site.email}?subject=${encodeURIComponent('WILSY correction: '+c.name)}">Report a correction</a></div><a class="mini-guide" href="/guides/compare-tech-salary-offers"><span>WILSY GUIDE</span><h3>Look beyond the biggest salary number.</h3><p>Base pay, bonus, and equity—explained.</p><strong>Read the guide</strong></a></aside></div><section class="related-companies"><div class="guides-heading"><h2>Keep exploring ${e(c.sector.toLowerCase())}.</h2><a href="/companies?sector=${encodeURIComponent(c.sector)}#companies">See this industry</a></div><div class="related-grid">${related.map(r=>`<a href="${pageUrl(r)}"><img src="/${e(r.logo)}" width="42" height="42" alt="${e(r.name)} logo" loading="lazy"><div><h3>${e(r.name)}</h3><p>${money(r.salary)} / year · INR estimate</p></div></a>`).join('')}</div></section></main>`;
  // Open roles known at deploy time are in the page itself, so search engines see them; company-jobs.js refreshes them.
  const roles=companyRoles.get(c.id);
  if(roles) body=body.replace(` data-company="${e(c.name)}" aria-labelledby="open-roles-title" hidden>`,` data-company="${e(c.name)}" aria-labelledby="open-roles-title">`)
    .replace('<span data-count></span></div><ul></ul>',`<span data-count>${roles.total.toLocaleString('en-IN')} open role${roles.total===1?'':'s'}</span></div><ul>${roles.jobs.map(job=>roleRow(job,rolesNow)).join('')}</ul>`)
    .replace(' data-all href=',roles.total<=6?' data-all hidden href=':' data-all href=')
    .replace('</a></section><section class="profile-pay-panel">','</a></section>'+hiringSignalsHtml(c.name,roles.signals,{asOf:signalsDate,skillHref:name=>skillNames.has(name)?'/skills/'+skillSlug(name):''})+'<section class="profile-pay-panel">');
  await write(pageUrl(c),documentPage({title:`${c.name}: careers & salary example`,description:`Explore ${c.name}, its ${usdTextToInr(s.title,fx.rate)} salary example (${money(c.salary)} per year, INR estimate), role location, and career links.`,route:pageUrl(c),active:'companies',body,structured:{'@context':'https://schema.org','@type':'WebPage',name:`${c.name}: careers & salary example`,url:site.origin+pageUrl(c),description:`Company research and a sourced salary example for ${c.name}.`,breadcrumb:{'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Companies',item:site.origin+'/companies'},{'@type':'ListItem',position:2,name:c.name,item:site.origin+pageUrl(c)}]}}}));
}

const groups=new Map();
for(const c of [...companies].sort((a,b)=>a.name.localeCompare(b.name))){const first=c.name[0].toUpperCase();const letter=/^[A-Z]$/.test(first)?first:'#';if(!groups.has(letter))groups.set(letter,[]);groups.get(letter).push(c);}
await write('/companies/all',documentPage({title:'All 1,000 companies A–Z',description:'Browse every employer in the WILSY directory with crawlable links to individual company profiles, salary examples, and career pages.',route:'/companies/all',active:'companies',body:`<main id="main-content" class="editorial-shell">${breadcrumb('All companies')}${hero('THE COMPLETE COLLECTION','Every company. A new possibility.','Browse all 1,000 employers by name, or use the directory filters to find your fit.')}<div class="alphabet-nav"><a class="primary-button" href="/companies#companies">Search & filter</a>${[...groups.keys()].map(k=>`<a href="#letter-${k==='#'?'numbers':k}">${k}</a>`).join('')}</div>${[...groups].map(([letter,items])=>`<section class="alphabet-section" id="letter-${letter==='#'?'numbers':letter}"><h2>${letter}</h2><div>${items.map(c=>`<a href="${pageUrl(c)}">${e(c.name)} <span></span></a>`).join('')}</div></section>`).join('')}</main>`}));
await write('/404',documentPage({title:'Page not found',description:'This page is unavailable. Search live jobs or browse the company directory on WILSY.',route:'/404',noindex:true,ads:false,body:`<main id="main-content" class="editorial-shell not-found">${hero('404 / A DIFFERENT DIRECTION','This page isn’t on the map.','The link may have changed. There are still 1,000 companies to explore.')}<a class="primary-button" href="/">Back to WILSY</a></main>`}),false);
// The installed app's offline page, served by the service worker for pages not visited before.
await write('/offline',documentPage({title:'You’re offline',description:'WILSY needs a connection to load this page.',route:'/offline',noindex:true,ads:false,body:`<main id="main-content" class="editorial-shell not-found">${hero('OFFLINE','You’re offline.','This page needs a connection. Pages you opened recently, and the job list, still work offline. Saved jobs stay on this device.')}<div class="hero-actions"><button class="primary-button" type="button" data-retry-page>Try again</button><a href="/jobs">Open the job list</a></div></main>`}),false);
await fs.writeFile(path.join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemap.map(route=>`<url><loc>${e(site.origin+route)}</loc><lastmod>${site.updatedAt}</lastmod></url>`).join('\n')}</urlset>`);
// Every indexable job page beyond the pre-built ones in sitemap.xml (live builds only).
const jobMap = liveJobs ? jobSitemap(liveJobs.jobs,{origin:site.origin,exclude:new Set(sitemap)}) : null;
if(jobMap){for(const file of jobMap.files)await fs.writeFile(path.join(out,file.name),file.xml);console.log(`Job sitemap: ${jobMap.count} job pages in ${jobMap.files.length} file(s) from ${liveJobs.jobs.length} live jobs.`);}
await fs.writeFile(path.join(out,'robots.txt'),`User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml\n${jobMap?jobMap.files.map(file=>`Sitemap: ${site.origin}/${file.name}\n`).join(''):''}`);
// security.txt (RFC 9116): where to report a security issue.
await fs.mkdir(path.join(out,'.well-known'),{recursive:true});
await fs.writeFile(path.join(out,'.well-known','security.txt'),`Contact: mailto:${site.email}
Expires: 2027-11-25T00:00:00.000Z
Preferred-Languages: en
Canonical: ${site.origin}/.well-known/security.txt
Policy: ${site.origin}/privacy#security
`);
await fs.writeFile(path.join(out,'ads.txt'),'google.com, pub-5489149193350421, DIRECT, f08c47fec0942fa0\n');
await fs.mkdir(path.join(out,'js'),{recursive:true});
await fs.mkdir(path.join(out,'css'),{recursive:true});
for(const file of ['app.js','directory-core.js','pay-format.js','site.js','data-client.js','supabase-config.js','jobs-core.js','ask-core.js','jobs.js','job-workspace-core.js','site-config.js','hackathons.js','hackathon-core.js','opportunities.js','opportunity-core.js','government-exam-core.js','government-jobs.js','ui-helpers.js','brand-assets.js','icons.js','job-card.js','job-text.js','home.js','home-board.js','home-pay.js','hero-light.js','dsa-cloud.js','dsa-enhancements.js','auth-client.js','account-sync.js','account.js','company-jobs.js','features.js','palette.js','palette-core.js','tracker.js','tracker-core.js','salaries.js','salary-core.js','salary-view.js','take-home.js','take-home-core.js','take-home-view.js','offer-core.js','offer-compare.js','resume-core.js','resume-match.js','resume-jobs-core.js','resume-contacts.js','easy-apply.js','resume-file.js','skills-core.js','calendar-core.js','scam-core.js','scam-check.js','hike-core.js','salary-hike.js','gratuity-core.js','gratuity.js','embed-builder.js','notice-core.js','notice-period.js','letters-core.js','career-letters.js','resume-builder-core.js','resume-builder.js','deadlines-core.js','deadlines.js','age-core.js','age-calculator.js','typing-core.js','typing-test.js','settlement-core.js','final-settlement.js','interview-core.js','interview-answers.js','govpay-core.js','gov-salary.js','epf-core.js','epf.js','cgpa-core.js','cgpa.js','experience-core.js','experience.js','job-facts.js','my-wilsy-core.js','my-wilsy.js','certs-core.js','certs.js','feature-job.js','fit-core.js','copy-core.js','copy-check.js','partners-card.js','apply-kit-core.js','apply-kit.js','job-history-core.js','job-history.js']) await fs.copyFile('js/'+file,path.join(out,'js',file));
for(const file of ['styles.css','editorial.css','jobs.css','polish.css','electric.css','hackathons.css','government-jobs.css','refined.css','job-workspace.css','tokens.css','shell.css','homepage.css','signature.css','jobs-premium.css','dsa.css','premium.css','account.css','features.css']) await fs.copyFile('css/'+file,path.join(out,'css',file));
for(const file of ['analytics.js','pwa.js']) await fs.copyFile('js/'+file,path.join(out,'js',file));
// The jobs widget lives at the site root (/embed.js), so the code people paste stays short.
await fs.copyFile('js/embed.js',path.join(out,'embed.js'));
await fs.cp('assets',path.join(out,'assets'),{recursive:true});
{
  // The app shell: the offline page, the job list (the installed app's start page) and what they load.
  const shell = await Promise.all(['offline.html','jobs.html'].map(f=>fs.readFile(path.join(out,f),'utf8')));
  const assets = await shellAssets(shell,url=>fs.readFile(path.join(out,url.slice(1)),'utf8'));
  await fs.writeFile(path.join(out,'sw.js'),serviceWorker({version:buildId,precache:['/offline','/jobs',...assets,'/assets/favicon.svg']}));
}
await fs.mkdir(path.join(out,'mathematical-sciences'),{recursive:true});
await fs.copyFile('research.html',path.join(out,'mathematical-sciences','pi-profile.html')); // temporary standalone page, not in sitemap
await fs.mkdir(path.join(out,'data'),{recursive:true});
for(const file of ['companies.json','exchange-rate.json','hackathon-branding.json','government-jobs.json'])await fs.copyFile('data/'+file,path.join(out,'data',file));
await fs.writeFile(path.join(out,'data/company-index.json'),JSON.stringify(companies.map(({id,name,logo})=>({id,name,logo}))));
await fs.writeFile(path.join(out,'data/salaries.json'),JSON.stringify(salaryRows(companies,fx.rate)));
{
  // The quick-search index: pages, landing pages, companies, guides and curated programmes.
  const curated=[];
  for(const cfg of Object.values(curatedSections)){const data=JSON.parse(await fs.readFile(cfg.file,'utf8'));for(const p of curatedEntries(data))curated.push([p.name,`${cfg.path}/${p.slug}`,cfg.label]);}
  await fs.writeFile(path.join(out,'data/search-index.json'),JSON.stringify(searchIndex({companies,guides,landing:landingPages.map(p=>[landingUrl(p),p.title]),curated,skills:skills.map(s=>[s.name,s.slug,s.total])})));
}
console.log(`Built ${sitemap.length} indexable pages, custom 404, sitemap, robots.txt, and ads.txt in dist.`);

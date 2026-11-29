# Chrome Web Store listing: WILSY Apply Helper

Build the upload with `node extension/store/pack.mjs`. It writes `extension/store/wilsy-apply-helper-<version>.zip`
(not committed). Upload it at https://chrome.google.com/webstore/devconsole (one-time US$5 developer account, made
by the WILSY owner). Paste the text below into the matching fields.

## Store listing tab

**Name:** WILSY Apply Helper

**Summary (from the manifest, 118 of 132 characters):**
Auto apply to jobs you pick on wilsy.in: fills each form, attaches your resume, submits. Waits for you at any CAPTCHA.

**Category:** Productivity (Workflow & Planning)

**Language:** English

**Description:**

Apply to many jobs without typing the same details again and again.

On wilsy.in/resume-match, upload your resume. WILSY ranks live jobs from 100% match down to 10%. Tick the jobs you
want, or press "Add my top 10", and press Auto apply.

The WILSY Apply Helper then works through your list, one job at a time:
- opens the job's application page in a new tab
- fills your name, email, phone, city and profile links
- attaches your resume PDF
- presses Submit and checks for the site's "thank you"
- closes the tab, waits a few seconds and opens the next job

It stops and waits for you, with a note at the bottom of the page, when:
- the site asks you to prove you're human (reCAPTCHA, hCaptcha, Turnstile): you tick it yourself
- a required question is left that only you can answer (work permit, salary, notice period): it is outlined in orange
- the site needs you to sign in or make an account
Then press "I submitted it, next job" or "Skip this job". Closing a tab skips that job.

Also: on any application page, click the WILSY icon and "Fill this form" to fill your saved details. You press Submit.

Private by design: your details and resume stay in Chrome on your computer and go only into the forms of the jobs you
picked. The extension sends nothing to WILSY. The resume is deleted from Chrome's storage when the run ends.
Sensitive questions (salary, visa, gender, date of birth, cover letter, "why this company") are never filled.

At most 25 jobs per run. You start every run, and you can stop it from the extension's popup at any time.
Some job sites' terms don't allow automated applications; check before you use it on a site.

**Homepage URL:** https://www.wilsy.in/resume-match
**Support URL:** https://www.wilsy.in/contact

**Icon:** `extension/icon-128.png` (128 x 128).

**Screenshots (1280 x 800):** upload the four in `store/screenshots/`, in order:
1. `1-match.png`: live jobs ranked against a resume, with the Auto apply bar
2. `2-auto-apply.png`: the Auto apply dialog (sample person)
3. `3-needs-you.png`: a form filled by the helper, stopped on a question only the person can answer
4. `4-progress.png`: progress on WILSY, one job waiting for the person

Shots 2 to 4 used a demo application form served on the test computer, so no real employer received anything;
the employer names in shots 3 and 4 are made up for that reason.

## Privacy practices tab

**Single purpose:**
Fill and submit job application forms for jobs the user picked on wilsy.in, one at a time, with the user's own details and resume.

**Permission justifications:**
- `tabs`: open each picked job's application page in a new tab, notice when it has loaded or been closed, and close it when that job is done.
- `scripting`: put the form-filling script into the job application page the extension opened (or the page the user asked it to fill).
- `storage`: keep the user's details, the job list and progress on the user's computer, because Chrome stops the background worker between jobs.
- `activeTab`: "Fill this form" fills the page the user is on when they click it.
- Host permission `https://*/*`: employers' application forms are on many different sites (Greenhouse, Lever, Ashby, company career pages), and the extension must open and fill whichever ones the user picked. It runs on a site only when the user started auto apply for a job there, or clicked Fill this form. The only script that runs on its own is a small bridge on wilsy.in.

**Remote code:** No, I am not using remote code. All scripts are in the package.

**Data usage (tick):**
- Personally identifiable information (name, email, phone, address/city): yes
- Personal communications / files: the resume PDF the user chose (tick the closest "website content / files" box the form offers)
- Not collected: health, financial, authentication, location (GPS), web history, user activity

**Certify (tick all three):** not sold to third parties; not used for purposes unrelated to the single purpose; not used for creditworthiness or lending.

**Privacy policy URL:** https://www.wilsy.in/privacy#apply-helper

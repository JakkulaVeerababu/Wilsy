# WILSY Apply Helper (Chrome extension)

Two things:

1. **Auto apply.** On [wilsy.in/resume-match](https://www.wilsy.in/resume-match), upload your resume, pick jobs
   (or "Add my top 10") and press **Auto apply**. Jobs with Easy Apply are sent by WILSY. For the rest, this
   extension opens each job in a new tab, one at a time, fills your details, attaches your resume PDF, presses
   Submit and looks for the site's "thank you". Then it closes the tab, waits a few seconds and opens the next.
2. **Fill this form.** On any application page, click the WILSY icon → **Fill this form** to fill your saved
   details. You press Submit.

## When it stops and waits for you

It never tries to get past a site's protections. On a job's tab it stops, explains why at the bottom of the
page and waits for you to finish and click **I submitted it, next job** (or **Skip this job**) when:

- the site shows a "prove you're human" box (reCAPTCHA, hCaptcha, Cloudflare Turnstile): tick it yourself;
- a required question is left that only you can answer (work permit, salary, notice period…): it is outlined in orange;
- the site needs you to sign in or make an account (Workday, iCIMS, Taleo and many company portals);
- it can't find the form or the Submit button, or the site shows an error after Submit.

Closing a job's tab skips that job. The popup shows progress and has **Stop auto apply**.

## Privacy and permissions

- Your details and resume are kept in Chrome's extension storage on your computer while auto apply runs, and
  go only to the job sites you picked. Nothing is sent to WILSY by the extension.
- `host_permissions: https://*/*` and `tabs`: to open each employer's application page and fill it. Auto apply
  starts only from wilsy.in, only for the jobs you picked and confirmed. At most 25 jobs per run.
- The only script on every page is `wilsy-bridge.js`, on wilsy.in only, which passes your request to the extension.
- Fields about other people and sensitive questions (salary, visa, gender, date of birth, cover letter, "why")
  are never filled: they are left for you.

Some job sites' terms don't allow automated applications. You start every run and see each application.

Ideas from applyai and JobNavigator (both MIT). No code copied.

## Install

1. Download this `extension` folder (GitHub → Code → Download ZIP, then unzip).
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the `extension` folder.
3. Reload wilsy.in/resume-match.

## Publishing

Listing it on the Chrome Web Store needs a developer account (one-time US$5) made by the WILSY owner.
Run `node extension/store/pack.mjs` to build the upload zip; the listing text and permission answers are in `store/LISTING.md`.

## Tests

`node --test extension/tests/*.test.mjs` (also part of `npm test`).

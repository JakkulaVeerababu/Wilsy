import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = {URL};
vm.runInNewContext(fs.readFileSync(new URL('../apply-core.js', import.meta.url), 'utf8'), {globalThis: context, URL});
const A = context.WilsyApply;

test('Lever and Ashby job links open on their application form; other https links stay', () => {
  assert.equal(A.applyPageUrl('https://jobs.lever.co/acme/0b1c2d3e-1111-2222-3333-444455556666'), 'https://jobs.lever.co/acme/0b1c2d3e-1111-2222-3333-444455556666/apply');
  assert.equal(A.applyPageUrl('https://jobs.ashbyhq.com/acme/0b1c2d3e-1111-2222-3333-444455556666'), 'https://jobs.ashbyhq.com/acme/0b1c2d3e-1111-2222-3333-444455556666/application');
  assert.equal(A.applyPageUrl('https://job-boards.greenhouse.io/acme/jobs/123'), 'https://job-boards.greenhouse.io/acme/jobs/123');
  assert.equal(A.applyPageUrl('http://example.com/job'), null);
  assert.equal(A.applyPageUrl('not a link'), null);
});

test('A visible CAPTCHA stops auto apply; invisible reCAPTCHA does not', () => {
  assert.equal(A.blockingCaptcha('https://www.google.com/recaptcha/api2/anchor?ar=1&k=x&size=normal'), true);
  assert.equal(A.blockingCaptcha('https://www.google.com/recaptcha/api2/anchor?ar=1&k=x&size=invisible'), false);
  assert.equal(A.blockingCaptcha('https://newassets.hcaptcha.com/captcha/v1/abc/static/hcaptcha.html'), true);
  assert.equal(A.blockingCaptcha('https://challenges.cloudflare.com/cdn-cgi/challenge-platform/turnstile'), true);
  assert.equal(A.blockingCaptcha('https://www.youtube.com/embed/x'), false);
});

test('Confirmation pages are recognised, and error messages are not taken for success', () => {
  for (const t of ['Thank you for applying!', 'Thanks for your interest in Acme', 'Your application has been submitted.', 'Application received', 'We have received your application'])
    assert.equal(A.done(t), true, t);
  for (const t of ['Apply for this job', 'This field is required', 'Thank you']) assert.equal(A.done(t), false, t);
  assert.equal(A.failed('Email is required'), true);
  assert.equal(A.successUrl('https://jobs.lever.co/acme/x/thanks'), true);
  assert.equal(A.successUrl('https://jobs.lever.co/acme/x/apply'), false);
});

test('Submit and open-form buttons, resume fields and sign-in walls', () => {
  for (const t of ['Submit application', 'Submit', 'Apply now', 'Send application']) assert.equal(A.isSubmitText(t), true, t);
  for (const t of ['Save draft', 'Cancel', 'Apply with LinkedIn']) assert.equal(A.isSubmitText(t), false, t);
  assert.equal(A.isOpenFormText('Apply for this job'), true);
  assert.ok(A.resumeFieldScore('Resume/CV *') > A.resumeFieldScore('Attachment'));
  assert.equal(A.resumeFieldScore('Cover letter'), -1);
  assert.equal(A.signInWall({hasPassword: true, text: ''}), true);
  assert.equal(A.signInWall({hasPassword: false, text: 'Create an account to apply'}), true);
  assert.equal(A.signInWall({hasPassword: false, text: 'First name'}), false);
});

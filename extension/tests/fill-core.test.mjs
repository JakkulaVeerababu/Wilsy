import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const context = {};
vm.runInNewContext(fs.readFileSync(new URL('../fill-core.js', import.meta.url), 'utf8'), {globalThis: context});
const {pickField, valueFor} = context.WilsyFill;
const pick = (label, extra = {}) => pickField({type: 'text', label, ...extra});

test('Greenhouse, Lever and Ashby style labels map to the right detail', () => {
  assert.equal(pick('First Name *'), 'firstName');
  assert.equal(pick('Last Name'), 'lastName');
  assert.equal(pick('Full name'), 'fullName');
  assert.equal(pick('Name'), 'fullName');
  assert.equal(pick('Email', {type: 'email'}), 'email');
  assert.equal(pick('Phone'), 'phone');
  assert.equal(pick('', {name: 'urls[LinkedIn]'}), 'linkedin');
  assert.equal(pick('GitHub URL'), 'github');
  assert.equal(pick('Portfolio'), 'website');
  assert.equal(pick('Current company'), 'currentCompany');
  assert.equal(pick('Location (City)'), 'location');
  assert.equal(pickField({type: 'text', autocomplete: 'section-x given-name'}), 'firstName');
});

test('Fields about someone else, sensitive questions and non-text inputs are left alone', () => {
  for(const label of ['Company name', 'Referrer name', 'School name', 'Emergency contact name', 'Hiring manager', 'Preferred name',
    'Expected salary (CTC)', 'Notice period', 'Do you need visa sponsorship?', 'Gender', 'Date of birth', 'Why do you want to work here?', 'Cover letter'])
    assert.equal(pick(label), null, label);
  for(const type of ['password', 'file', 'checkbox', 'radio', 'hidden', 'submit']) assert.equal(pickField({type, label: 'Email'}), null, type);
});

test('Values come only from the saved profile; a full name joins first and last', () => {
  const profile = {firstName: ' Asha ', lastName: 'Rao', email: 'asha@example.com'};
  assert.equal(valueFor('fullName', profile), 'Asha Rao');
  assert.equal(valueFor('email', profile), 'asha@example.com');
  assert.equal(valueFor('github', profile), '');
  assert.equal(valueFor('fullName', null), '');
});

test('The click-to-fill helper never submits; auto apply starts only from wilsy.in and never touches a CAPTCHA', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  assert.deepEqual(manifest.permissions.sort(), ['activeTab', 'scripting', 'storage', 'tabs']);
  assert.deepEqual(manifest.content_scripts.map(c => c.js), [['wilsy-bridge.js']], 'the only script on every page is the bridge');
  assert.ok(manifest.content_scripts[0].matches.every(m => /wilsy\.in|127\.0\.0\.1|localhost/.test(m)), 'the bridge runs on wilsy.in only');
  const fill = fs.readFileSync(new URL('../fill.js', import.meta.url), 'utf8');
  assert.doesNotMatch(fill, /\.submit\(|requestSubmit|type="?submit"?\]?'?\)?\.click/);
  const auto = fs.readFileSync(new URL('../auto.js', import.meta.url), 'utf8');
  assert.match(auto, /Only wilsy\.in can start auto apply/);
  const run = fs.readFileSync(new URL('../apply-run.js', import.meta.url), 'utf8');
  // A CAPTCHA is only detected, to stop and ask the person: never clicked, typed into or sent anywhere.
  assert.doesNotMatch(run, /recaptcha[^\n]*\.click|captcha[^\n]*(solve|token|2captcha|anticaptcha|capsolver)/i);
  assert.match(run, /askPerson\(parts\.join\(' '\), captcha \? 'captcha'/);
});

test('a field labelled just "Name" takes the full name, whatever its internal name (Ashby)', () => {
  assert.equal(pickField({type: 'text', label: 'Name*', name: '_systemfield_name', id: '_systemfield_name'}), 'fullName');
  assert.equal(pickField({type: 'text', label: 'Company name', name: 'x'}), null);
});

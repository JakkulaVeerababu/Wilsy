import test from 'node:test';
import assert from 'node:assert/strict';
import {resumeContacts} from '../js/resume-contacts.js';
import {matchBands} from '../js/resume-jobs-core.js';

test('contact details come from the top of a resume', () => {
  const c = resumeContacts(`PRIYA SHARMA
Bengaluru · priya.sharma@example.com · +91 98765 43210
linkedin.com/in/priya-sharma · github.com/priyasharma · priya.dev
Skills: Python, SQL`);
  assert.equal(c.name, 'Priya Sharma');
  assert.equal(c.email, 'priya.sharma@example.com');
  assert.equal(c.phone, '+91 98765 43210');
  assert.equal(c.linkedin, 'https://linkedin.com/in/priya-sharma');
  assert.equal(c.github, 'https://github.com/priyasharma');
  assert.equal(c.portfolio, 'https://priya.dev');
});

test('missing details stay empty', () => {
  const c = resumeContacts('Curriculum Vitae\nExperience\n2020 - 2022 Analyst');
  assert.deepEqual(c, {name: '', email: '', phone: '', linkedin: '', github: '', portfolio: ''});
});

test('matches are grouped from 100% down and below 10% is left out', () => {
  const bands = matchBands([100, 92, 75, 55, 31, 12, 5].map(score => ({score})));
  assert.deepEqual(bands.map(b => [b.label, b.items.map(r => r.score)]), [
    ['Top matches', [100, 92]], ['Strong matches', [75]], ['Good matches', [55]], ['Partial matches', [31]], ['Stretch roles', [12]]]);
});

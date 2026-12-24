import test from 'node:test';
import assert from 'node:assert/strict';
import {variedJobs} from '../js/job-card.js';

test('Homepage job list shows one role per company before repeating an employer', () => {
  const jobs = [
    {id: 1, company: 'Codes Health'}, {id: 2, company: 'Codes Health'}, {id: 3, company: 'MongoDB'},
    {id: 4, company_slug: 'mongodb', company: 'MongoDB'}, {id: 5, company: 'Aspire'}, {id: 6, company: 'mongodb'},
  ];
  assert.deepEqual(variedJobs(jobs, 3).map(j => j.id), [1, 3, 5]);
  assert.deepEqual(variedJobs(jobs, 6).map(j => j.id), [1, 3, 5, 2, 4, 6]);
  assert.deepEqual(variedJobs([], 6), []);
});

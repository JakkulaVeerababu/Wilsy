// Easy Apply inboxes: where applications sent from WILSY go. Only for the founder, after checking that the
// employer or partner owns the address and agreed to receive applications (an email from that address is enough).
//   JOBS_DATABASE_URL=… node collectors/apply-inbox.mjs list
//   JOBS_DATABASE_URL=… node collectors/apply-inbox.mjs add --job 123456 --email hr@example.com --note "Featured, agreed by email 29 Nov"
//   JOBS_DATABASE_URL=… node collectors/apply-inbox.mjs add --platform thejobcompany --email jobs@partner.example --note "Partner agreement"
//   JOBS_DATABASE_URL=… node collectors/apply-inbox.mjs remove --job 123456   (or --platform thejobcompany)
import {parseArgs} from 'node:util';
import pg from 'pg';
import {emailOk} from '../frontend/scripts/apply-handler.mjs';

const {positionals: [command = 'list'], values} = parseArgs({allowPositionals: true, options: {
  job: {type: 'string'}, platform: {type: 'string'}, email: {type: 'string'}, note: {type: 'string'}}});
const url = process.env.JOBS_DATABASE_URL;
if (!url) { console.error('Set JOBS_DATABASE_URL first.'); process.exit(1); }
if (command !== 'list' && !!values.job === !!values.platform) { console.error('Give exactly one of --job or --platform.'); process.exit(1); }
if (values.job && !/^\d{1,15}$/.test(values.job)) { console.error('--job must be a job number.'); process.exit(1); }
if (values.platform && !/^[a-z0-9_-]{2,40}$/.test(values.platform)) { console.error('--platform must be a source name such as thejobcompany.'); process.exit(1); }

const client = new pg.Client({connectionString: url, ssl: {rejectUnauthorized: false}});
await client.connect();
try {
  if (command === 'add') {
    if (!emailOk(values.email || '')) throw new Error('--email must be a valid address.');
    const target = values.job ? ['job_id', values.job] : ['ats_platform', values.platform];
    await client.query(`delete from wilsy_private.apply_inboxes where ${target[0]} = $1`, [target[1]]);
    await client.query(`insert into wilsy_private.apply_inboxes (${target[0]}, email, note) values ($1, $2, $3)`, [target[1], values.email, values.note || null]);
    console.log(`Easy Apply on: ${target[0]} ${target[1]} → ${values.email}`);
  } else if (command === 'remove') {
    const target = values.job ? ['job_id', values.job] : ['ats_platform', values.platform];
    const {rowCount} = await client.query(`delete from wilsy_private.apply_inboxes where ${target[0]} = $1`, [target[1]]);
    console.log(rowCount ? `Easy Apply off for ${target[0]} ${target[1]}.` : 'There was no inbox for that.');
  } else if (command === 'list') {
    const {rows} = await client.query(`select coalesce('job ' || job_id, 'source ' || ats_platform) as target, email, note, created_at::date as added
      from wilsy_private.apply_inboxes order by created_at`);
    console.table(rows);
  } else throw new Error('Commands: list, add, remove.');
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { await client.end(); }

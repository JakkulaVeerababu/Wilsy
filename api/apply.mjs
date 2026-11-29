import {createApplyHandlers} from '../frontend/scripts/apply-handler.mjs';

// Vercel Node.js function for /api/apply: GET ?job=ID (does the job take Easy Apply?) and POST (send one).
const {status, apply} = createApplyHandlers();
export const GET = request => status(request);
export const POST = request => apply(request);

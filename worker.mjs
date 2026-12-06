import pg from 'pg';
import {createJobsRequest} from './frontend/scripts/jobs-db.mjs';
import {createSearchHandler} from './frontend/scripts/search-handler.mjs';
import {createJobsRpcHandler} from './frontend/scripts/jobs-rpc-handler.mjs';

async function runWithHeroku(env, ctx, handler, request) {
  let client;
  const connect = async (url) => {
    if (!client) {
      client = new pg.Client({
        connectionString: url,
        ssl: {rejectUnauthorized: false},
        connectionTimeoutMillis: 5000,
        statement_timeout: 8000,
      });
      await client.connect();
    }
    return client;
  };
  try {
    const jobsRequest = createJobsRequest({env, connect});
    return await handler({request: jobsRequest})(request);
  } finally {
    if (client) ctx.waitUntil(client.end().catch(() => {}));
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/search' && request.method === 'GET') {
      return runWithHeroku(env, ctx, createSearchHandler, request);
    }
    if (url.pathname === '/api/jobs-rpc' && request.method === 'POST') {
      return runWithHeroku(env, ctx, createJobsRpcHandler, request);
    }
    return env.ASSETS.fetch(request);
  },
};

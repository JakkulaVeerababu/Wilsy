import pg from 'pg';
import {createJobsRequest} from './frontend/scripts/jobs-db.mjs';
import {createSearchHandler} from './frontend/scripts/search-handler.mjs';
import {createJobsRpcHandler} from './frontend/scripts/jobs-rpc-handler.mjs';

async function runWithHeroku(env, ctx, handler, request) {
  let client;
  const usingHyperdrive = Boolean(env.HYPERDRIVE?.connectionString);
  const dbEnv = usingHyperdrive ? {...env, JOBS_DATABASE_URL: env.HYPERDRIVE.connectionString} : env;
  const connect = async (url) => {
    if (!client) {
      client = new pg.Client({
        connectionString: url,
        ...(usingHyperdrive ? {} : {ssl: {rejectUnauthorized: false}}),
        connectionTimeoutMillis: 5000,
        statement_timeout: 8000,
      });
      await client.connect().catch((err) => {
        console.error('pg connect error:', err?.message || err, err?.code);
        throw err;
      });
    }
    return client;
  };
  try {
    const jobsRequest = createJobsRequest({env: dbEnv, connect});
    const res = await handler({request: jobsRequest})(request);
    if (res.status >= 500) console.error('Handler returned', res.status);
    return res;
  } catch (err) {
    console.error('Worker DB error:', err?.message || err, err?.stack);
    throw err;
  } finally {
    if (client) ctx.waitUntil(client.end().catch(() => {}));
  }
}

function applyAssetHeaders(pathname, response) {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  if (pathname !== '/embed' && pathname !== '/embed.html') {
    headers.set('X-Frame-Options', 'DENY');
  }

  if (pathname.startsWith('/assets/fonts/') || pathname.startsWith('/css/b-')) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (pathname.startsWith('/assets/logos/') || pathname.startsWith('/assets/hackathons/')) {
    headers.set('Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
  } else if (pathname.startsWith('/js/') || pathname.startsWith('/data/')) {
    headers.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/research') {
      return Response.redirect(new URL('/mathematical-sciences/pi-profile', url), 302);
    }
    if (url.pathname === '/api/search' && request.method === 'GET') {
      return runWithHeroku(env, ctx, createSearchHandler, request);
    }
    if (url.pathname === '/api/jobs-rpc' && request.method === 'POST') {
      return runWithHeroku(env, ctx, createJobsRpcHandler, request);
    }
    const response = await env.ASSETS.fetch(request);
    return applyAssetHeaders(url.pathname, response);
  },
};

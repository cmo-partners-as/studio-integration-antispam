/* ==========================================================================
   The same engine behind an HTTP endpoint.

   The library covers anything written in Node. This exists for everything
   else: a Python app, a PHP site, a form on a platform we do not control.
   One call, one answer, nothing stored.

       POST /check
       X-Api-Key: <key>
       { "submission": { ...form fields... }, "ownHosts": ["example.no"] }

       -> { "verdict": "block", "score": 13, "reasons": [...] }

   Deliberately not stored: no submission text is written anywhere. The
   service keeps a counter per key and nothing else, so it can be put in
   front of someone else's form without becoming a copy of their leads.
   ========================================================================== */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { check } = require('./lib/engine.js');

const PORT = process.env.PORT || 8080;
/* Keys come from the environment as "key:owner,key:owner". No key, no service:
   an open endpoint would be a free spam-testing tool for the people we are
   filtering out. */
const KEYS = new Map(
  String(process.env.ANTISPAM_KEYS || '')
    .split(',')
    .map((pair) => pair.split(':'))
    .filter(([k]) => k)
    .map(([k, owner]) => [k.trim(), (owner || 'unknown').trim()]),
);

/* The caller may send its own domains with every request. Most callers have
   one site and would rather set it once, so the service carries a default. */
const OWN_HOSTS = String(process.env.OWN_HOSTS || '')
  .split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);

const counts = new Map();

/* A page to try it on. Reading a score is one thing; pasting a real
   submission in and watching the reasons appear is what makes the filter
   trustworthy enough to put in front of a form. */
const PAGE = (() => {
  try { return fs.readFileSync(path.join(__dirname, 'public', 'index.html')); }
  catch { return null; }
})();

function send(res, code, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    if (!PAGE) return send(res, 404, { ok: false, error: 'no_page' });
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PAGE);
  }
  if (req.method === 'GET' && req.url === '/health') {
    return send(res, 200, { ok: true, keys: KEYS.size, ownHosts: OWN_HOSTS.length });
  }
  if (req.method !== 'POST' || req.url !== '/check') {
    return send(res, 404, { ok: false, error: 'not_found' });
  }

  const key = String(req.headers['x-api-key'] || '');
  const owner = KEYS.get(key);
  if (!owner) return send(res, 401, { ok: false, error: 'unauthorized' });

  let raw = '';
  let tooBig = false;
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 64 * 1024) { tooBig = true; req.destroy(); }
  });
  req.on('end', () => {
    if (tooBig) return send(res, 413, { ok: false, error: 'too_large' });
    let body;
    try {
      body = JSON.parse(raw || '{}');
    } catch {
      return send(res, 400, { ok: false, error: 'bad_json' });
    }
    const result = check(body.submission, {
      ownHosts: body.ownHosts && body.ownHosts.length ? body.ownHosts : OWN_HOSTS,
      seenBefore: !!body.seenBefore,
    });
    counts.set(owner, (counts.get(owner) || 0) + 1);
    send(res, 200, { ok: true, ...result });
  });
});

server.listen(PORT, () => console.log(`cmo-antispam listening on ${PORT}, ключей ${KEYS.size}`));

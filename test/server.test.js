// test/server.test.js — starts the real server and talks HTTP to it.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { once } = require('events');
const { start, shutdown, main } = require('../tools/server');

let server, base;

before(async () => {
  const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  fs.writeFileSync(path.join(siteDir, 'hello.html'), '<h1>Hello</h1>');
  // port 0: the operating system picks any free port
  server = start({ port: 0, siteDir, appEnv: 'test' });
  await once(server, 'listening');
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  shutdown(server, 'test');
  await once(server, 'close');
});

test('/health reports ok and the environment', async () => {
  const res = await fetch(`${base}/health`);
  assert.strictEqual(res.status, 200);
  const body = await res.json();
  assert.strictEqual(body.status, 'ok');
  assert.strictEqual(body.env, 'test');
});

test('a built page is served as HTML', async () => {
  const res = await fetch(`${base}/hello.html`);
  assert.strictEqual(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(await res.text(), /<h1>Hello<\/h1>/);
});

test('the home page links to every page', async () => {
  const res = await fetch(`${base}/`);
  assert.match(await res.text(), /<a href="\/hello.html">/);
});

test('a missing page is a 404', async () => {
  const res = await fetch(`${base}/nope.html`);
  assert.strictEqual(res.status, 404);
});

test('only .html files are served', async () => {
  const res = await fetch(`${base}/package.json`);
  assert.strictEqual(res.status, 404);
});

test('/visits without a database is a 503', async () => {
  const res = await fetch(`${base}/visits`);
  assert.strictEqual(res.status, 503);
});

test('/visits returns the count from the counter', async () => {
  const counter = { hit: async () => 5 };
  const s = start({ port: 0, siteDir: os.tmpdir(), appEnv: 'test' }, counter);
  await once(s, 'listening');
  const res = await fetch(`http://localhost:${s.address().port}/visits`);
  const body = await res.json();
  assert.strictEqual(body.visits, 5);
  assert.strictEqual(body.served_by, os.hostname());
  shutdown(s, 'test');
  await once(s, 'close');
});

test('a database error is a 500, not a crash', async () => {
  const counter = { hit: async () => { throw new Error('gone'); } };
  const s = start({ port: 0, siteDir: os.tmpdir(), appEnv: 'test' }, counter);
  await once(s, 'listening');
  const res = await fetch(`http://localhost:${s.address().port}/visits`);
  assert.strictEqual(res.status, 500);
  shutdown(s, 'test');
  await once(s, 'close');
});

test('shutdown closes the database counter when provided', async () => {
  let ended = false;
  const counter = { hit: async () => 1, end: async () => { ended = true; } };
  const s = start({ port: 0, siteDir: os.tmpdir(), appEnv: 'test' }, counter);
  await once(s, 'listening');
  shutdown(s, 'test', counter);
  await once(s, 'close');
  assert.strictEqual(ended, true);
});

test('main exits with 1 on invalid PORT', async () => {
  let code = null;
  await main({ PORT: 'bad' }, (c) => { code = c; });
  assert.strictEqual(code, 1);
});

test('main starts cleanly without DB_URL and with a healthy counter', async () => {
  const s1 = await main({ PORT: '0', SITE_DIR: os.tmpdir(), APP_ENV: 'test' });
  await once(s1, 'listening');
  shutdown(s1, 'test');
  await once(s1, 'close');

  let inited = false;
  let ended = false;
  const fake = {
    init: async () => { inited = true; },
    hit: async () => 1,
    end: async () => { ended = true; },
  };
  const s2 = await main(
    { PORT: '0', SITE_DIR: os.tmpdir(), APP_ENV: 'test', DB_URL: 'postgres://db/site' },
    () => { throw new Error('should not exit'); },
    () => fake,
  );
  await once(s2, 'listening');
  assert.strictEqual(inited, true);
  shutdown(s2, 'test', fake);
  await once(s2, 'close');
  assert.strictEqual(ended, true);
});

test('main exits with 1 on AggregateError and normal DB error', async () => {
  let code1 = null;
  await main(
    { PORT: '0', DB_URL: 'postgres://localhost/site' },
    (c) => { code1 = c; },
    () => ({ init: async () => { throw new AggregateError([new Error('e1'), new Error('e2')]); } }),
  );
  assert.strictEqual(code1, 1);

  let code2 = null;
  await main(
    { PORT: '0', DB_URL: 'postgres://127.0.0.1:1/nope' },
    (c) => { code2 = c; },
  );
  assert.strictEqual(code2, 1);
});

test('the banner is shown on the home page, as text', async () => {
  const s = start({
    port: 0,
    siteDir: os.tmpdir(),
    appEnv: 'test',
    banner: 'Tests & <b>trials</b>',
  });
  await once(s, 'listening');
  const res = await fetch(`http://localhost:${s.address().port}/`);
  assert.match(await res.text(), /Tests &amp; &lt;b>trials/);
  shutdown(s, 'test');
  await once(s, 'close');
});

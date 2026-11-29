import assert from 'node:assert/strict';

process.env.DEEPSEEK_API_KEY = 'test-key';
process.env.DEEPSEEK_API_URL = 'https://example.test/chat';
process.env.DEEPSEEK_MODEL = 'deepseek-flash';

const { default: health } = await import('../api/health.js');
const { default: report } = await import('../api/report.js');

function response() {
  return {
    code: 0,
    body: null,
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
}

const h = response();
health({ method: 'GET' }, h);
assert.equal(h.code, 200);
assert.equal(h.body.configured, true);
assert.equal(h.body.model, 'deepseek-flash');
assert.deepEqual(h.body.models, ['deepseek-flash', 'deepseek-v4-pro']);

const bad = response();
await report({ method: 'POST', body: { prompt: 'x'.repeat(80), model: 'deepseek-v4.1-flash' } }, bad);
assert.equal(bad.code, 400);
assert.match(bad.body.error, /当前接口支持/);

const missing = response();
process.env.DEEPSEEK_API_KEY = '';
await report({ method: 'POST', body: { prompt: 'x'.repeat(80), model: 'deepseek-flash', apiKey: '' } }, missing);
assert.equal(missing.code, 400);
assert.match(missing.body.error, /API Key/);

const originalFetch = global.fetch;
let forwarded = null;
global.fetch = async (url, options) => {
  forwarded = { url, options };
  return new Response(JSON.stringify({ choices: [{ message: { content: '这是一份测试报告。' } }] }), {
    status: 200,
    headers: { 'content-type': 'application/json' }
  });
};

const ok = response();
process.env.DEEPSEEK_API_KEY = '';
await report({ method: 'POST', body: { prompt: 'x'.repeat(80), model: 'deepseek-flash', apiKey: 'sk-browser' } }, ok);
assert.equal(ok.code, 200);
assert.equal(ok.body.text, '这是一份测试报告。');
assert.equal(ok.body.model, 'deepseek-flash');
assert.equal(forwarded.url, 'https://example.test/chat');
assert.equal(forwarded.options.headers.Authorization, 'Bearer sk-browser');
assert.equal(JSON.parse(forwarded.options.body).max_tokens, 900);

process.env.DEEPSEEK_API_KEY = 'env-key';
const fromEnv = response();
await report({ method: 'POST', body: { prompt: 'x'.repeat(80), model: 'deepseek-flash' } }, fromEnv);
assert.equal(fromEnv.code, 200);
assert.equal(forwarded.options.headers.Authorization, 'Bearer env-key');
process.env.DEEPSEEK_API_KEY = '';

global.fetch = async () => new Response('{"error":"bad key"}', { status: 401 });
const rejected = response();
process.env.DEEPSEEK_API_KEY = 'test-key';
await report({ method: 'POST', body: { prompt: 'x'.repeat(80), model: 'deepseek-flash' } }, rejected);
assert.equal(rejected.code, 502);
assert.match(rejected.body.error, /拒绝了这把 Key/);

global.fetch = originalFetch;
console.log('Vercel API tests PASS (health, model validation, BYOK, env key, 401 mapping)');

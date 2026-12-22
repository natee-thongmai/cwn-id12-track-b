// TC-REQ-1 (B14) · node --test · fake HTTP server records the request of callModel() and answers a valid SSE stream
// env RR_REPO = repo root under test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
const repo = process.env.RR_REPO;
test('TC-REQ-1 callModel request to NGINX (stream · 512 · logprobs · data URL · headers)', async () => {
  const { callModel } = await import(`${repo}/hw/app/web/lib/dispatcher.mjs`);
  const { loadPrompt } = await import(`${repo}/hw/app/web/lib/ai-client.mjs`);
  let seen = null;
  const srv = http.createServer((req, res) => {
    let body = ''; req.on('data', c => { body += c; });
    req.on('end', () => {
      seen = { method: req.method, path: req.url, headers: req.headers, body };
      res.writeHead(200, { 'content-type': 'text/event-stream', 'x-request-id': 'a'.repeat(32), 'x-upstream': '127.0.0.1:8001' });
      const text = '{"items": [{"name": "A", "qty": "1", "price": "1"}], "total": "1"}';
      res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { role: 'assistant', content: '' } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: text }, logprobs: { content: [{ token: text, logprob: -0.01 }] } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 } })}\n\n`);
      res.end('data: [DONE]\n\n');
    });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const data = readFileSync(process.env.RR_PNG);
  const res = await callModel({ url: `http://127.0.0.1:${port}/v1/chat/completions`, key: 'k-test', model: 'trained', prompt: await loadPrompt(`${repo}/hw/results/train/prompt.md`), item: { item_label: 'i2_s1_t1 ก.png', mime: 'image/png' }, data, attempt: 2 });
  srv.close();
  const b = JSON.parse(seen.body);
  const url = b.messages.flatMap(m => (Array.isArray(m.content) ? m.content : [])).find(c => c.type === 'image_url').image_url.url;
  const report = { method: seen.method, path: seen.path, authorization: seen.headers.authorization, x_attempt: seen.headers['x-attempt'], x_item_name: seen.headers['x-item-name'],
    stream: b.stream, temperature: b.temperature, max_tokens: b.max_tokens, logprobs: b.logprobs, top_logprobs: b.top_logprobs, include_usage: b.stream_options && b.stream_options.include_usage, model: b.model,
    data_url_prefix: url.slice(0, 22), sha_equal: crypto.createHash('sha256').update(Buffer.from(url.split(',')[1], 'base64')).digest('hex') === crypto.createHash('sha256').update(data).digest('hex'), ok: res.ok };
  console.log('REQ1 ' + JSON.stringify(report));
  assert.equal(seen.method, 'POST'); assert.equal(seen.path, '/v1/chat/completions');
  assert.equal(seen.headers.authorization, 'Bearer k-test'); assert.equal(seen.headers['x-attempt'], '2');
  assert.equal(seen.headers['x-item-name'], 'i2_s1_t1%20%E0%B8%81.png');
  assert.equal(b.stream, true); assert.equal(b.temperature, 0); assert.equal(b.max_tokens, 512); assert.equal(b.logprobs, true); assert.equal(b.top_logprobs, 1);
  assert.equal(b.stream_options.include_usage, true); assert.equal(b.model, 'trained');
  assert.ok(url.startsWith('data:image/png;base64,')); assert.ok(report.sha_equal); assert.equal(res.ok, true);
});

// RU-UNIT helper (B14): calls the web's own functions and prints one JSON object · usage: node js_units.mjs <repo root> <case>
import { readFileSync } from 'node:fs';
const [repo, which] = process.argv.slice(2);
const lib = `${repo}/hw/app/web/lib`;
const R = await import(`${lib}/rules.mjs`);
const out = {};
if (which === 'ANS') {
  out.ans1 = R.decideStatus({ total: 0, n_items: 2, sum_items: 0, conf_pct: 90 });
  out.ans2 = R.decideStatus(null);
  out.ans3_money = ['60.000', 'Rp 1,346,000', 'abc', '', null].map(R.moneyToInt);
  out.ans3_total = ['{"items":[],"total":60.0}', '{"items":[],"total":60000}'].map(t => { const a = R.parseModelText(t, [], 10); return a && a.total; });
  const ok = '{"items":[{"name":"A","qty":"1","price":"5"}],"total":"5"}';
  out.ans4 = { a: R.parseModelText(ok, [], 511), b: R.parseModelText(ok, [], 512), c: R.parseModelText('{"items": [', [], 20), d: R.confPct([]), e: R.confPct([{ logprob: -1 }]) };
}
if (which === 'G5') {
  out.g5 = [[1, false], [2, false], [3, false], [3, true]].map(([a, o]) => R.g5AfterAttempt(a, o));
  const { callModel } = await import(`${lib}/dispatcher.mjs`);
  const hang = (url, opts) => new Promise((_, reject) => { opts.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; reject(e); }); });
  const t0 = Date.now();
  const res = await callModel({ url: 'http://x/v1/chat/completions', key: 'k', model: 'trained', prompt: { system: 's', user: 'u' }, item: { item_label: 'a.png', mime: 'image/png' }, data: readFileSync(process.argv[4]), attempt: 1, fetchImpl: hang, timeout: 50 });
  out.call = { ok: res.ok, error: res.error, ms: Date.now() - t0 };
  out.limits = { ATTEMPT_TIMEOUT_MS: R.LIMITS.ATTEMPT_TIMEOUT_MS, MAX_ATTEMPTS: R.LIMITS.MAX_ATTEMPTS };
  out.env = readFileSync(`${repo}/hw/app/.env.example`, 'utf8').split('\n').filter(l => l.startsWith('AI_TIMEOUT_MS='));
}
if (which === 'G6') out.g6 = [[198, 1, false], [190, 10, false], [199, 1, false], [200, 1, false], [200, 8, false], [200, 9, false], [200, 5, true]].map(([p, n, u]) => R.g6Check(p, n, u));
if (which === 'G9') {
  out.g9 = [[2, 1, 0], [1, 15, 0], [9, 1, 0], [1, 0, 0], [0, 0, 0], [107, 27, 0], [109, 27, 0]].map(([a, b, c]) => R.g9OkRate(a, b, c).text);
  out.g10 = [799, 800, 801, null].map(R.g10Alert);
}
if (which === 'PROMPT') {
  const { loadPrompt } = await import(`${lib}/ai-client.mjs`);
  const p = await loadPrompt(`${repo}/hw/results/train/prompt.md`);
  out.prompt = { system_len: typeof p.system === 'string' ? p.system.length : null, user_len: typeof p.user === 'string' ? p.user.length : null };
}
console.log(JSON.stringify(out));

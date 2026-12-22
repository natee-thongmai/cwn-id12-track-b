// bughunt-probe.mjs · B14 · BLIND detector for every rule that BUG_MODE=1 may break (A4: R1–R4 and G3–G6 at their boundaries)
// Written before any BUG_MODE=1 run and before hw/docs/BUGS-SECRET.md was opened · expected values come only from
// PROBLEM.md §5 / §9 and the common rules G3–G6 (WEB-SPEC) · API level (plain fetch) · usage: node bughunt-probe.mjs <out.json>
// It resets the stack under test (127.0.0.1:3430 · X-Test-Key hw-test-key) several times.
import fs from 'node:fs';

const BASE = process.env.RR_BASE || 'http://127.0.0.1:3430', KEY = 'hw-test-key', PASS = 'Hw-test-pass';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108020000009077' + '53de0000000c4944415478da63f8ffff3f0005fe02fe0dc644e20000000049454e44ae426082', 'hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FINAL = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
const pad = (k, w = 2) => String(k).padStart(w, '0');

async function test(path, body) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'X-Test-Key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }); return r.status; }
async function login(u) { const r = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: u, password: PASS }) }); return r.headers.get('set-cookie').split(';')[0]; }
async function send(cookie, names, urgent = false) {
  const fd = new FormData(); fd.append('urgent', urgent ? 'true' : 'false');
  for (const n of names) fd.append('files', new Blob([PNG], { type: 'image/jpeg' }), n);
  const r = await fetch(BASE + '/api/batches', { method: 'POST', headers: { cookie }, body: fd });
  return { status: r.status, retry: r.headers.get('retry-after'), json: await r.json().catch(() => null) };
}
async function list(cookie) { const r = await fetch(BASE + '/api/items', { headers: { cookie } }); return (await r.json()).items; }
async function wait(cookie, ids, ms = 90000) {
  const t0 = Date.now(), want = new Set(ids);
  while (Date.now() - t0 < ms) { const it = (await list(cookie)).filter(i => want.has(i.id)); if (it.length === want.size && it.every(i => FINAL.includes(i.status))) return it; await sleep(400); }
  return (await list(cookie)).filter(i => want.has(i.id));
}
async function pending(cookie) { const r = await fetch(BASE + '/api/telemetry', { headers: { cookie } }); return (await r.json()).pending; }

const out = { started: new Date().toISOString(), base: BASE, build: await (await fetch(BASE + '/api/build')).json(), rules: {} };
const point = (rule, name, expected, actual) => {
  const r = out.rules[rule] || (out.rules[rule] = { points: [], deviations: 0 });
  const ok = JSON.stringify(expected) === JSON.stringify(actual);
  r.points.push({ name, expected, actual, ok }); if (!ok) r.deviations++;
};

// ---- R1–R4 (+ G7) · PROBLEM §5 boundary table · one normal batch ----
// reset clears sessions → log in again after every reset (fix after the first BUG_MODE=1 run crashed in G4 with 401 · expected values unchanged)
let st, rv, ad;
async function reset() { await test('/api/test/reset'); st = await login('staff1'); rv = await login('reviewer1'); ad = await login('admin1'); }
await reset();
const R = [
  ['R1', 'i2_s499999_t499999.jpg', 'OK'], ['R1', 'i2_s500000_t500000.jpg', 'WARN'], ['R1', 'i2_s500001_t500001.jpg', 'WARN'],
  ['R2', 'i2_s99001_t100000.jpg', 'OK'], ['R2', 'i2_s99000_t100000.jpg', 'OK'], ['R2', 'i2_s98999_t100000.jpg', 'WARN'],
  ['R2', 'i2_s100999_t100000.jpg', 'OK'], ['R2', 'i2_s101000_t100000.jpg', 'OK'], ['R2', 'i2_s101001_t100000.jpg', 'WARN'],
  ['R3', 'i0_s0_t21000.jpg', 'ALERT'], ['R3', 'i1_s21000_t21000.jpg', 'OK'], ['R3', 'i2_s21000_t21000.jpg', 'OK'],
  ['R4', 'i2_s21000_t0.jpg', 'INVALID'], ['R4', 'i1_s1_t1.jpg', 'OK'], ['R4', 'i1_s2_t2.jpg', 'OK'], ['R4', 'i0_s5_t0.jpg', 'INVALID'],
  ['G7', 'i0_s0_t600000.jpg', 'ALERT'], ['G7', 'i0_s0_t0.jpg', 'INVALID'], ['G7', 'i0_s0_t500000.jpg', 'ALERT'], ['G7', 'i2_s0_t600000.jpg', 'WARN'],
];
{
  const r = await send(st, R.map(x => x[1]));
  const done = await wait(rv, r.json.items.map(i => i.id));
  const by = Object.fromEntries(done.map(i => [i.item, i.status]));
  for (const [rule, f, want] of R) point(rule, f, want, by[f] || 'missing');
}

// ---- G3 · urgent batch ≤ 5 ----
for (const [n, urgent, want] of [[4, true, 201], [5, true, 201], [6, true, 400], [6, false, 201]]) {
  const r = await send(st, Array.from({ length: n }, (_, k) => `i2_s21000_t21000_g3${urgent ? 'u' : 'n'}${n}_${k + 1}.jpg`), urgent);
  point('G3', `${urgent ? 'urgent' : 'normal'} ${n}`, want === 400 ? [400, 'G3_URGENT_LIMIT'] : [201, n], want === 400 ? [r.status, r.json && r.json.error] : [r.status, r.json && r.json.accepted]);
  if (r.status === 201) { const d = await wait(rv, r.json.items.map(i => i.id)); point('G3', `${urgent ? 'urgent' : 'normal'} ${n} data-urgent`, Array(n).fill(urgent), d.map(i => i.urgent)); }
}

// ---- G4 · 4 : 1 (V9 + streak 3/4 + no normal waiting) ----
for (const [label, batches, want] of [
  ['V9 n10 + u5 + u5', [[10, 'n', false], [5, 'u', true, 1], [5, 'u', true, 6]], 'u01 u02 u03 u04 n01 u05 u06 u07 u08 n02 u09 u10 n03 n04 n05 n06 n07 n08 n09 n10'],
  ['n2 + u4 (streak 3 → urgent)', [[2, 'n', false], [4, 'u', true, 1]], 'u01 u02 u03 u04 n01 n02'],
  ['n2 + u5 (streak 4 → normal)', [[2, 'n', false], [5, 'u', true, 1]], 'u01 u02 u03 u04 n01 u05 n02'],
  ['u5 + u5 (no normal)', [[5, 'u', true, 1], [5, 'u', true, 6]], 'u01 u02 u03 u04 u05 u06 u07 u08 u09 u10'],
]) {
  await reset(); await test('/api/test/dispatcher', { paused: true });
  const ids = [];
  for (const [n, p, urgent, from = 1] of batches) { const r = await send(st, Array.from({ length: n }, (_, k) => `i2_s21000_t21000_${p}${pad(from + k)}.jpg`), urgent); ids.push(...((r.json && r.json.items) || []).map(i => i.id)); }
  await test('/api/test/dispatcher', { paused: false });
  const d = await wait(rv, ids);
  const got = d.filter(i => i.seq).sort((a, b) => a.seq - b.seq).map(i => i.item.replace('i2_s21000_t21000_', '').replace('.jpg', '')).join(' ');
  point('G4', label, want, got);
}

// ---- G5 · ≤ 3 attempts ----
await reset();
{
  const r = await send(st, ['i2_s21000_t21000_fail2.jpg', 'poison_i2_s21000_t21000.jpg', 'i2_s21000_t21000_okg5.jpg']);
  const d = await wait(rv, r.json.items.map(i => i.id));
  const by = Object.fromEntries(d.map(i => [i.item, [i.status, i.attempts]]));
  point('G5', 'fail2 (500, 500, 200)', ['OK', 3], by['i2_s21000_t21000_fail2.jpg']);
  point('G5', 'poison (500 × 3)', ['ERROR', 3], by['poison_i2_s21000_t21000.jpg']);
  point('G5', 'normal item in the same batch', ['OK', 1], by['i2_s21000_t21000_okg5.jpg']);
  await sleep(5000);
  const again = (await list(rv)).find(i => i.item === 'poison_i2_s21000_t21000.jpg');
  point('G5', 'poison attempts 5 s after ERROR (no 4th)', 3, again && again.attempts);
}

// ---- G6 · P + n ≤ 200 · Retry-After = max(60, ceil((P + n − 200) / 8) × 60) ----
await reset(); await test('/api/test/dispatcher', { paused: true });
{
  let k = 0; const cap = n => Array.from({ length: n }, () => `i2_s21000_t21000_cap${pad(++k, 3)}.jpg`);
  for (let b = 0; b < 6; b++) await send(st, cap(30));
  point('G6', 'P after 6 × 30', 180, await pending(ad));
  let r = await send(st, cap(19)); point('G6', 'P 180 + 19 = 199', [201, 199], [r.status, await pending(ad)]);
  r = await send(st, cap(1)); point('G6', 'P 199 + 1 = 200', [201, 200], [r.status, await pending(ad)]);
  r = await send(st, cap(1)); point('G6', 'P 200 + 1 = 201', [429, '60', 'G6_CAPACITY'], [r.status, r.retry, r.json && r.json.error]);
  r = await send(st, cap(8)); point('G6', 'P 200 + 8 = 208', [429, '60'], [r.status, r.retry]);
  r = await send(st, cap(9)); point('G6', 'P 200 + 9 = 209', [429, '120'], [r.status, r.retry]);
  r = await send(st, cap(30)); point('G6', 'P 200 + 30 = 230', [429, '240'], [r.status, r.retry]);
  r = await send(st, Array.from({ length: 5 }, (_, j) => `i2_s21000_t21000_capu${j + 1}.jpg`), true); point('G6', 'urgent 5 at P 200', [201, 200], [r.status, await pending(ad)]);
}
await test('/api/test/dispatcher', { paused: false });
for (let i = 0; i < 120 && (await pending(ad)) > 0; i++) await sleep(1000);
await reset();

out.ended = new Date().toISOString();
out.summary = Object.fromEntries(Object.entries(out.rules).map(([k, v]) => [k, v.deviations ? `DEVIATES (${v.deviations} of ${v.points.length} points)` : `as specified (${v.points.length} points)`]));
fs.writeFileSync(process.argv[2] + '.tmp', JSON.stringify(out, null, 1)); fs.renameSync(process.argv[2] + '.tmp', process.argv[2]);
for (const [k, v] of Object.entries(out.rules)) {
  console.log(`${k}: ${out.summary[k]}`);
  for (const p of v.points.filter(x => !x.ok)) console.log(`   ✗ ${p.name}: expected ${JSON.stringify(p.expected)} got ${JSON.stringify(p.actual)}`);
}

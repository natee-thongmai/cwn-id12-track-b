// RU-G6 · TEST-PLAN §4.6 · reset → PAUSE · TCs in order · before each TC telemetry-pending must equal "P before"
// (otherwise single-run prep: reset → PAUSE → normal cap* batches of ≤ 30 until P) · cleanup: RESUME → WAIT pending = 0
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, pause, submitUI, submitApi, items, waitPending, openResults, rowsOf, once, range, pad, payload, sleep } from '../lib/rr.mjs';
import { acc, rejApi, rejUi } from '../lib/checks.mjs';

const CAP = k => `i2_s21000_t21000_cap${pad(k, 3)}.jpg`;
const pendingApi = async () => { const a = await api('admin1'); const j = await (await a.get('/api/telemetry')).json(); await a.dispose(); return j.pending; };

async function prep(rec, P) {
  const now = await pendingApi();
  rec.check('precondition telemetry-pending = P before', P, now);
  if (now === P) return;
  rec.mode = 'รันเดี่ยว'; rec.note(`precondition P=${now} ≠ ${P} → single-run prep: reset → PAUSE → cap001…cap${pad(P, 3)}`);
  rec.checks.pop();
  await reset(); await pause(true);
  const st = await api('staff1');
  for (let k = 1; k <= P; k += 30) await submitApi(st, range(Math.min(30, P - k + 1), j => CAP(k + j - 1)));
  await st.dispose();
  rec.check('precondition after prep', P, await pendingApi());
}
async function telemetryShot(page, rec, caption) {
  await as(page, 'admin1'); await page.goto('/telemetry');
  const el = page.getByTestId('telemetry-pending'); await el.waitFor();
  await sleep(1200);                                     // the tile polls every 1 s
  const text = (await el.innerText()).trim();
  await rec.shot(page, caption, 2);
  return text;
}
async function sendUI(page, rec, files, urgent = false) {
  await as(page, 'staff1'); await page.goto('/submit');
  await page.getByTestId('submit-files').setInputFiles(files.map(payload));
  if (urgent) await page.getByTestId('submit-urgent').check();
  const r = await submitUI(page, [], false, { goto: false });
  await page.getByTestId(r.status === 201 ? 'submit-ok' : 'submit-error').waitFor({ timeout: 10000 }).catch(() => {});
  return r;
}

test.describe('RU-G6', () => {
  test.beforeAll(async () => { await once('RU-G6', async () => { await reset(); return { pause: await pause(true) }; }); });
  test.afterAll(async () => {                              // cleanup (even when a TC failed)
    await pause(false);
    const a = await api('admin1'); await waitPending(a, v => v === 0, 120000); await a.dispose();
  });

  tc('TC-G6-1', 'P 0 · 6 × 30 normal → ACC(30) × 6 · pending 180', 'E2E', async ({ page, rec }) => {
    await prep(rec, 0);
    for (let b = 0; b < 6; b++) {
      const r = await sendUI(page, rec, range(30, j => CAP(b * 30 + j)));
      acc(rec, r, 30, ` [cap${pad(b * 30 + 1, 3)}–cap${pad(b * 30 + 30, 3)}]`);
      if (b === 0 || b === 5) await rec.shot(page, `staff1 batch ${b + 1}/6 → ${r.status}`, 1.2);
    }
    rec.check('telemetry-pending text', '180', await telemetryShot(page, rec, 'admin1 /telemetry'));
  });
  tc('TC-G6-2', 'P 180 · 19 normal (P + n = 199) → ACC(19)', 'E2E', async ({ page, rec }) => {
    await prep(rec, 180);
    const r = await sendUI(page, rec, range(19, j => CAP(180 + j))); await rec.shot(page, `staff1 cap181–cap199 → ${r.status}`, 1.5);
    acc(rec, r, 19);
    rec.check('telemetry-pending text', '199', await telemetryShot(page, rec, 'admin1 /telemetry'));
  });
  tc('TC-G6-3', 'P 199 · 1 normal (P + n = 200) → ACC(1)', 'E2E', async ({ page, rec }) => {
    await prep(rec, 199);
    const r = await sendUI(page, rec, [CAP(200)]); await rec.shot(page, `staff1 cap200 → ${r.status}`, 1.5);
    acc(rec, r, 1);
    rec.check('telemetry-pending text', '200', await telemetryShot(page, rec, 'admin1 /telemetry'));
  });
  tc('TC-G6-4', 'P 200 · 1 normal (P + n = 201) → 429 · Retry-After 60', 'E2E + API', async ({ page, rec }) => {
    await prep(rec, 200);
    const rv = await api('reviewer1'); const before = (await items(rv)).length;
    const r = await sendUI(page, rec, [CAP(201)]);
    await rejUi(rec, page);
    const text = await page.getByTestId('submit-error').innerText().catch(() => '');
    rec.check('submit-error text contains 60', 'contains 60', text, /60/.test(text));
    await rec.shot(page, `staff1 cap201 → ${r.status} ${r.json && r.json.error}`, 3);
    rec.check('header Retry-After', '60', r.headers['retry-after'] ?? null);
    rec.check('JSON retry_after', 60, r.json && r.json.retry_after);
    await rejApi(rec, r, 429, 'G6_CAPACITY', rv, before);
    await as(page, 'reviewer1'); await openResults(page);
    rec.check('rows …_cap201.jpg', 0, (await rowsOf(page)).filter(x => x.item === CAP(201)).length);
    await rv.dispose();
  });
  tc('TC-G6-5', 'P 200 · urgent 5 → ACC(5) · pending stays 200', 'E2E', async ({ page, rec }) => {
    await prep(rec, 200);
    const r = await sendUI(page, rec, range(5, j => `i2_s21000_t21000_capu${j}.jpg`), true); await rec.shot(page, `staff1 urgent capu1–capu5 → ${r.status}`, 1.5);
    acc(rec, r, 5);
    rec.check('telemetry-pending text', '200', await telemetryShot(page, rec, 'admin1 /telemetry'));
  });
  for (const [id, n, ra] of [['TC-G6-6', 8, '60'], ['TC-G6-7', 9, '120'], ['TC-G6-8', 30, '240']]) {
    tc(id, `P 200 · ${n} normal (P + n = ${200 + n}) → 429 · Retry-After ${ra}`, 'API', async ({ browser, rec }) => {
      await prep(rec, 200);
      const rv = await api('reviewer1'), st = await api('staff1');
      const before = (await items(rv)).length;
      const r = await submitApi(st, range(n, j => `i2_s21000_t21000_x${n}_${pad(j)}.jpg`));
      rec.check('header Retry-After', ra, r.headers['retry-after'] ?? null);
      await rejApi(rec, r, 429, 'G6_CAPACITY', rv, before);
      await rec.card(browser, { heading: `POST /api/batches · ${n} normal at P = 200 (staff1)`, body: `HTTP ${r.status}\nRetry-After: ${r.headers['retry-after']}\n${JSON.stringify(r.json)}` });
      await rv.dispose(); await st.dispose();
    });
  }
  tc('TC-G6-9', 'RESUME → pending ≤ 199 → PAUSE → 1 normal → ACC(1)', 'E2E', async ({ page, rec }) => {
    await prep(rec, 200);
    await pause(false);
    const a = await api('admin1'); const p = await waitPending(a, v => v <= 199, 60000); await a.dispose();
    await pause(true);
    rec.check('pending after RESUME ≤ 199', '≤ 199', p, p !== null && p <= 199);
    const r = await sendUI(page, rec, [CAP(202)]); await rec.shot(page, `staff1 cap202 → ${r.status}`, 2);
    acc(rec, r, 1);
    await telemetryShot(page, rec, 'admin1 /telemetry');
  });
});

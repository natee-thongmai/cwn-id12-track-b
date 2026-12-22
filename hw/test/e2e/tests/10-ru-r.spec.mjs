// RU-R · TEST-PLAN §4.1 (18 minimum TCs of PROBLEM §9) + §4.2 PRI-3..5 · MOCK-2..4 · ANS-5
// setup: reset → staff1 sends ONE normal batch of the 24 files via /submit → WAIT · every TC then reads ROW(f) as reviewer1
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, loginUI, submitUI, waitFinal, openResults, rowsOf, mark, once, itemDetail, Rec, payload } from '../lib/rr.mjs';
import { std, acc, rowsExist } from '../lib/checks.mjs';

// file → [TC, expected status, expected answer {total, n_items, sum_items}] (TEST-PLAN §4.1 / §4.2 · TEST-DATA §1.5)
const CASES = [
  ['TC-R1-1', 'i2_s499999_t499999.jpg', 'OK', [499999, 2, 499999]],
  ['TC-R1-2', 'i2_s500000_t500000.jpg', 'WARN', [500000, 2, 500000]],
  ['TC-R1-3', 'i2_s500001_t500001.jpg', 'WARN', [500001, 2, 500001]],
  ['TC-R2-1', 'i2_s99001_t100000.jpg', 'OK', [100000, 2, 99001]],
  ['TC-R2-2', 'i2_s99000_t100000.jpg', 'OK', [100000, 2, 99000]],
  ['TC-R2-3', 'i2_s98999_t100000.jpg', 'WARN', [100000, 2, 98999]],
  ['TC-R2-4', 'i2_s100999_t100000.jpg', 'OK', [100000, 2, 100999]],
  ['TC-R2-5', 'i2_s101000_t100000.jpg', 'OK', [100000, 2, 101000]],
  ['TC-R2-6', 'i2_s101001_t100000.jpg', 'WARN', [100000, 2, 101001]],
  ['TC-R3-1', 'i0_s0_t21000.jpg', 'ALERT', [21000, 0, 0]],
  ['TC-R3-2', 'i1_s21000_t21000.jpg', 'OK', [21000, 1, 21000]],
  ['TC-R3-3', 'i2_s21000_t21000.jpg', 'OK', [21000, 2, 21000]],
  ['TC-R4-1', 'i2_s21000_t0.jpg', 'INVALID', [null, 2, 21000]],
  ['TC-R4-2', 'i1_s1_t1.jpg', 'OK', [1, 1, 1]],
  ['TC-R4-3', 'i1_s2_t2.jpg', 'OK', [2, 1, 2]],
  ['TC-PRI-1', 'i0_s0_t600000.jpg', 'ALERT', [600000, 0, 0]],
  ['TC-PRI-2', 'i0_s0_t0.jpg', 'INVALID', [null, 0, 0]],
  ['TC-MOCK-1', 'lunch.jpg', 'OK', [21000, 2, 21000]],
  ['TC-PRI-3', 'i2_s600000_t600000.jpg', 'WARN', [600000, 2, 600000]],
  ['TC-PRI-4', 'i2_s0_t600000.jpg', 'WARN', [600000, 2, 0]],
  ['TC-PRI-5', 'i0_s0_t500000.jpg', 'ALERT', [500000, 0, 0]],
  ['TC-MOCK-2', 'i2_s500000_t500000_a.jpg', 'WARN', [500000, 2, 500000]],
  ['TC-MOCK-3', 'I2_S99000_T100000.JPG', 'OK', [100000, 2, 99000]],
  ['TC-MOCK-4', 'i1_s21000_t21000.png', 'OK', [21000, 1, 21000]],
];
const FILES = CASES.map(c => c[1]);

test.describe('RU-R', () => {
  let setup;
  test.beforeAll(async ({ browser }) => {
    setup = await once('RU-R', async () => {
      await reset();
      const page = await browser.newPage();
      const rec = new Rec('RU-R-setup', 'setup');
      await loginUI(page, 'staff1');
      await page.goto('/submit');
      await page.getByTestId('submit-files').setInputFiles(FILES.map(payload));
      await rec.shot(page, 'staff1 /submit · 24 files selected (normal)', 1.5);
      const resp = await submitUI(page, [], false, { goto: false });
      await page.getByTestId('submit-ok').waitFor({ timeout: 10000 }).catch(() => {});
      await rec.shot(page, `POST /api/batches → ${resp.status} accepted=${resp.json && resp.json.accepted}`, 1.5);
      const rv = await api('reviewer1');
      const w = await waitFinal(rv, (resp.json && resp.json.items || []).map(i => i.id));
      await page.close(); await rv.dispose();
      return { resp, wait: { ok: w.ok, ms: w.ms }, ids: Object.fromEntries((resp.json && resp.json.items || []).map(i => [i.item, i.id])), frames: rec.frames };
    });
  });

  for (const [id, f, S] of CASES) {
    tc(id, `${f} → ${S}`, 'E2E', async ({ page, rec }) => {
      rec.reuse(setup.frames);
      acc(rec, setup.resp, 24, ' (RU-R batch)');
      rec.check('WAIT ≤ 60 s', 'all FINAL', setup.wait.ok ? `all FINAL in ${(setup.wait.ms / 1000).toFixed(1)} s` : `timeout ${setup.wait.ms} ms`, setup.wait.ok);
      await as(page, 'reviewer1');
      await openResults(page, 24);
      const rows = await rowsOf(page);
      rowsExist(rec, rows, FILES, 'ROW of all 24 files of the batch');
      std(rec, rows, f, S);
      await mark(page, [f]);
      await rec.shot(page, `reviewer1 /results · ROW(${f})`, 2.5);
    });
  }

  tc('TC-ANS-5', 'answer of all 24 files = {T, I, S, conf_pct 90}', 'API', async ({ page, browser, rec }) => {
    rec.reuse(setup.frames.slice(-1));
    const rv = await api('reviewer1');
    const lines = [];
    for (const [, f, , [T, I, S]] of CASES) {
      const d = await itemDetail(rv, setup.ids[f]);
      const it = d.json && d.json.item, raw = d.json && d.json.raw;
      const want = { total: T, n_items: I, sum_items: S, conf_pct: 90 };
      rec.check(`${f} item.answer`, want, it ? it.answer : null);
      const ct = raw && raw.completion_tokens;
      rec.check(`${f} raw.text non-empty · completion_tokens 1–511`, 'text>0 · 1..511', `text=${raw && raw.text ? raw.text.length : 0} · ct=${ct}`,
        !!(raw && typeof raw.text === 'string' && raw.text.length > 0 && Number.isInteger(ct) && ct >= 1 && ct <= 511));
      lines.push(`GET /api/items/${setup.ids[f]} ${f}\n  answer=${JSON.stringify(it && it.answer)} completion_tokens=${ct}`);
    }
    await rv.dispose();
    await rec.card(browser, { heading: 'GET /api/items/<id> × 24 (reviewer1)', body: lines.join('\n'), hold: 4 });
  });
});

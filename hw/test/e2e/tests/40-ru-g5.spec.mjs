// RU-G5 · TEST-PLAN §4.5 · setup: reset → staff1 sends batch A (5 files) and batch B (4 files) via /submit → WAIT both
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, submitUI, waitFinal, openResults, rowsOf, mark, once, payload, Rec, loginUI, items, itemDetail, sleep } from '../lib/rr.mjs';
import { acc, firstRow } from '../lib/checks.mjs';

const A = ['i2_s21000_t21000_fail2.jpg', 'poison_i2_s21000_t21000.jpg', 'i2_s500000_t500000_fail2.jpg', 'mockbadjson_i2_s21000_t21000.jpg', 'mocktrunc_i2_s21000_t21000.jpg'];
const B = ['i2_s21000_t21000_g54_fail2.jpg', 'poison_g54_i2_s21000_t21000.jpg', 'i2_s21000_t21000_ok1.jpg', 'i1_s21000_t21000_ok2.jpg'];
const POISON = 'poison_i2_s21000_t21000.jpg';

test.describe('RU-G5', () => {
  let setup;
  test.beforeAll(async ({ browser }) => {
    setup = await once('RU-G5', async () => {
      await reset();
      const page = await browser.newPage();
      const rec = new Rec('RU-G5-setup', 'setup');
      await loginUI(page, 'staff1');
      const out = {};
      for (const [k, files] of [['A', A], ['B', B]]) {
        await page.goto('/submit');
        await page.getByTestId('submit-files').setInputFiles(files.map(payload));
        out[k] = await submitUI(page, [], false, { goto: false });
        await page.getByTestId('submit-ok').waitFor({ timeout: 10000 }).catch(() => {});
        await rec.shot(page, `staff1 sent batch ${k} (${files.length} files) → ${out[k].status}`, 1.2);
      }
      const rv = await api('reviewer1');
      const ids = [...out.A.json.items, ...out.B.json.items].map(i => i.id);
      const w = await waitFinal(rv, ids, 120000);
      await rv.dispose(); await page.close();
      const idOf = Object.fromEntries([...out.A.json.items, ...out.B.json.items].map(i => [i.item, i.id]));
      return { out, wait: { ok: w.ok, ms: w.ms }, idOf, frames: rec.frames };
    });
  });
  async function rowsShot(page, rec, names, caption = 'reviewer1 /results') {
    await as(page, 'reviewer1'); await openResults(page, 9);
    const rows = await rowsOf(page);
    await mark(page, names); await rec.shot(page, caption, 2.5);
    return rows;
  }
  const base = rec => {
    rec.reuse(setup.frames);
    acc(rec, setup.out.A, 5, ' [batch A]'); acc(rec, setup.out.B, 4, ' [batch B]');
    rec.check('WAIT (A and B)', 'all FINAL', setup.wait.ok ? `all FINAL in ${(setup.wait.ms / 1000).toFixed(1)} s` : 'timeout', setup.wait.ok);
  };
  const attr = (rows, f, k) => (firstRow(rows, f) ? firstRow(rows, f)[k] : 'no row');

  tc('TC-G5-1', 'fail2 (500 · 500 · 200) → OK · attempts 3', 'E2E', async ({ page, rec }) => {
    base(rec); const f = A[0]; const rows = await rowsShot(page, rec, [f]);
    rec.check(`ROW(${f}) data-status`, 'OK', attr(rows, f, 'status'));
    rec.check(`ROW(${f}) data-attempts`, '3', attr(rows, f, 'attempts'));
    rec.check(`ROW(${f}) data-original-status`, 'OK', attr(rows, f, 'original'));
  });
  tc('TC-G5-2', 'poison (500 × 3) → ERROR · attempts 3 · no 4th', 'E2E', async ({ page, rec }) => {
    base(rec); const f = POISON; let rows = await rowsShot(page, rec, [f]);
    rec.check(`ROW(${f}) data-status`, 'ERROR', attr(rows, f, 'status'));
    rec.check(`ROW(${f}) data-attempts`, '3', attr(rows, f, 'attempts'));
    await sleep(5000);
    rows = await rowsShot(page, rec, [f], 'reviewer1 /results · 5 s after FINAL');
    rec.check(`ROW(${f}) data-attempts 5 s later`, '3', attr(rows, f, 'attempts'));
  });
  tc('TC-G5-3', 'R1 + fail2 → WARN · attempts 3', 'E2E', async ({ page, rec }) => {
    base(rec); const f = A[2]; const rows = await rowsShot(page, rec, [f]);
    rec.check(`ROW(${f}) data-status`, 'WARN', attr(rows, f, 'status'));
    rec.check(`ROW(${f}) data-attempts`, '3', attr(rows, f, 'attempts'));
  });
  tc('TC-G5-4', 'batch B: fail2 · poison · ok1 · ok2', 'E2E', async ({ page, rec }) => {
    base(rec); const rows = await rowsShot(page, rec, B);
    rec.check('statuses in order', ['OK', 'ERROR', 'OK', 'OK'], B.map(f => attr(rows, f, 'status')));
    rec.check('data-attempts in order', ['3', '3', '1', '1'], B.map(f => attr(rows, f, 'attempts')));
  });
  for (const [id, f, err] of [['TC-G5-5', A[3], 'bad_json'], ['TC-G5-6', A[4], 'truncated']]) {
    tc(id, `${f} → ERROR · attempts 3 · error ${err}`, 'API', async ({ browser, rec }) => {
      base(rec);
      const rv = await api('reviewer1');
      const d = await itemDetail(rv, setup.idOf[f]); const it = (d.json && d.json.item) || {};
      rec.check('item.status', 'ERROR', it.status ?? null);
      rec.check('item.attempts', 3, it.attempts ?? null);
      rec.check('item.error', err, it.error ?? null);
      rec.check('item.answer', null, it.answer === undefined ? 'missing' : it.answer);
      await rec.card(browser, { heading: `GET /api/items/${setup.idOf[f]} (reviewer1)`, body: JSON.stringify(d.json, null, 1).slice(0, 3000) });
      await rv.dispose();
    });
  }
  tc('TC-G5-7', 'resend poison as a new batch → 2 ERROR rows, different ids', 'E2E', async ({ page, rec }) => {
    rec.reuse(setup.frames);
    const rv = await api('reviewer1');
    let pre = (await items(rv)).filter(i => i.item === POISON);
    if (!(pre.length === 1 && pre[0].status === 'ERROR')) {                           // precondition failed → single-run prep
      rec.mode = 'รันเดี่ยว'; rec.note(`precondition: ${pre.length} poison rows · single-run prep (reset → send poison → WAIT)`);
      const { reset: rs } = await import('../lib/rr.mjs'); await rs();
      const st = await api('staff1'); const { submitApi } = await import('../lib/rr.mjs');
      const r0 = await submitApi(st, [POISON]); await waitFinal(rv, r0.json.items.map(i => i.id)); await st.dispose();
    }
    await as(page, 'staff1');
    await page.goto('/submit');
    await page.getByTestId('submit-files').setInputFiles([payload(POISON)]);
    const resp = await submitUI(page, [], false, { goto: false });
    await rec.shot(page, `staff1 resends ${POISON} → ${resp.status}`, 1.5);
    acc(rec, resp, 1);
    const w = await waitFinal(rv, ((resp.json && resp.json.items) || []).map(i => i.id));
    rec.check('WAIT', 'all FINAL', w.ok ? 'all FINAL' : 'timeout', w.ok);
    await as(page, 'reviewer1'); await openResults(page);
    const rows = (await rowsOf(page)).filter(r => r.item === POISON);
    rec.check('rows with data-item=poison', 2, rows.length);
    rec.check('both rows ERROR · attempts 3', [['ERROR', '3'], ['ERROR', '3']], rows.map(r => [r.status, r.attempts]));
    const api2 = (await items(rv)).filter(i => i.item === POISON);
    rec.check('2 items in GET /api/items with different id', 2, new Set(api2.map(i => i.id)).size);
    await mark(page, [POISON]);
    await page.evaluate(f => document.querySelectorAll(`[data-testid="result-row"][data-item="${f}"]`).forEach(e => { e.style.outline = '3px solid #e8590c'; }), POISON);
    await rec.shot(page, 'reviewer1 /results · 2 poison rows', 2.5);
    await rv.dispose();
  });
});

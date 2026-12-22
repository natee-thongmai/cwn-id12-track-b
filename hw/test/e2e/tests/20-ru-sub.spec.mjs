// RU-SUB · TEST-PLAN §4.3 · G1 · G2 · G3 · VAL-1 · staff1 via /submit · reset once at the start of the RU
// every TC is independent: REJ compares the item count of reviewer1 right before and 5 s after its own request
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, submitUI, submitApi, items, waitFinal, openResults, rowsOf, mark, once, range, pad, payload } from '../lib/rr.mjs';
import { std, acc, rowsExist, rejApi, rejUi, firstRow } from '../lib/checks.mjs';

const MB5 = 5 * 1024 * 1024;
const n = (s) => `i2_s21000_t21000_${s}`;

test.describe('RU-SUB', () => {
  test.beforeAll(async () => { await once('RU-SUB', async () => { await reset(); return {}; }); });

  // accepted batch through the UI: ACC(n) · WAIT · rows (+ STD when `status` is given)
  async function accepted(page, rec, files, { urgent = false, status = 'OK', stdCheck = true, timed = false } = {}) {
    await as(page, 'staff1');
    await page.goto('/submit');
    await page.getByTestId('submit-files').setInputFiles(files.map(payload));
    if (urgent) await page.getByTestId('submit-urgent').check();
    await rec.shot(page, `staff1 /submit · ${files.length} file(s)${urgent ? ' · ด่วน' : ''}`, 1.5);
    const resp = await submitUI(page, [], false, { goto: false });
    await page.getByTestId('submit-ok').waitFor({ timeout: 10000 }).catch(() => {});
    await rec.shot(page, `POST /api/batches → ${resp.status}`, 1.5);
    acc(rec, resp, files.length);
    const rv = await api('reviewer1');
    const w = await waitFinal(rv, ((resp.json && resp.json.items) || []).map(i => i.id));
    rec.check('WAIT (all FINAL ≤ 60 s from 201)', 'all FINAL', w.ok ? `${(w.ms / 1000).toFixed(1)} s` : `timeout ${w.ms} ms`, w.ok);
    if (timed) rec.check('time 201 → last FINAL ≤ 60.0 s', '≤ 60.0', (w.ms / 1000).toFixed(1), w.ok && w.ms <= 60000);
    await rv.dispose();
    await as(page, 'reviewer1');
    await openResults(page, files.length);
    const names = files.map(f => (typeof f === 'string' ? f : f.name));
    const rows = await rowsOf(page);
    rowsExist(rec, rows, names);
    if (stdCheck) for (const f of names) std(rec, rows, f, status, { urgent: urgent ? 'true' : 'false' });
    await mark(page, names);
    await rec.shot(page, 'reviewer1 /results', 2.5);
    return rows;
  }
  // rejected batch: E2E → REJ-API (a)-(d) from the intercepted response + REJ-UI (e)-(g) on the same page
  async function rejectedUI(page, rec, files, http, code, { urgent = false } = {}) {
    const rv = await api('reviewer1');
    const before = (await items(rv)).length;
    await as(page, 'staff1');
    await page.goto('/submit');
    if (files.length) await page.getByTestId('submit-files').setInputFiles(files.map(payload));
    if (urgent) await page.getByTestId('submit-urgent').check();
    const resp = await submitUI(page, [], false, { goto: false });
    await rejUi(rec, page);
    await rec.shot(page, `staff1 /submit → ${resp.status} ${resp.json && resp.json.error}`, 3);
    await rejApi(rec, resp, http, code, rv, before);
    await rv.dispose();
    return resp;
  }
  async function rejectedAPI(rec, files, http, code, { urgent = false, label = '' } = {}) {
    const rv = await api('reviewer1'), st = await api('staff1');
    const before = (await items(rv)).length;
    const resp = await submitApi(st, files, urgent);
    await rejApi(rec, resp, http, code, rv, before, label);
    await rv.dispose(); await st.dispose();
    return resp;
  }
  async function noRow(rec, page, re, label) {
    await as(page, 'reviewer1');
    await openResults(page);
    const rows = await rowsOf(page);
    rec.check(label, 0, rows.filter(r => re.test(r.item)).length);
    await rec.shot(page, `reviewer1 /results · ${label}`, 2);
  }
  const card = (rec, browser, heading, lines) => rec.card(browser, { heading, body: lines.join('\n'), hold: 3 });

  tc('TC-G1-1', 'normal batch of 30 → ACC(30) · all OK ≤ 60 s', 'E2E', async ({ page, rec }) => {
    await accepted(page, rec, range(30, k => n(`b30_${pad(k)}.jpg`)), { timed: true });
  });
  tc('TC-G1-2', 'normal batch of 31 → 400 G1_TOO_MANY', 'E2E', async ({ page, rec }) => {
    await rejectedUI(page, rec, range(31, k => n(`b31_${pad(k)}.jpg`)), 400, 'G1_TOO_MANY');
    await noRow(rec, page, /_b31_/, 'rows with _b31_');
  });
  tc('TC-G1-3', '0 files → rejected (UI) · 400 G1_EMPTY (API)', 'E2E + API', async ({ page, browser, rec }) => {
    const rv = await api('reviewer1');
    const before = (await items(rv)).length;
    await as(page, 'staff1');
    await page.goto('/submit');
    await page.getByTestId('submit-send').click();
    await rejUi(rec, page);
    await rec.shot(page, 'staff1 /submit · send with no file', 3);
    await new Promise(r => setTimeout(r, 5000));
    rec.check('UI: items before = after 5 s', before, (await items(rv)).length);
    const st = await api('staff1');
    const fd = new FormData(); fd.append('urgent', 'false');
    const r = await st.post('/api/batches', { multipart: fd });
    const resp = { status: r.status(), json: await r.json().catch(() => null) };
    await rejApi(rec, resp, 400, 'G1_EMPTY', rv, (await items(rv)).length, ' [API]');
    await card(rec, browser, 'API: multipart without a files part', [`POST /api/batches (urgent=false, no "files" part)`, `→ HTTP ${resp.status}`, JSON.stringify(resp.json)]);
    await rv.dispose(); await st.dispose();
  });
  tc('TC-G1-4', 'normal batch of 1 → ACC(1) · OK', 'E2E', async ({ page, rec }) => {
    await accepted(page, rec, [n('b1.jpg')]);
  });
  tc('TC-G2-1', '5,242,880 bytes → ACC · OK', 'E2E', async ({ page, rec }) => {
    await accepted(page, rec, [{ name: n('5mb.jpg'), size: MB5 }]);
  });
  tc('TC-G2-2', '5,242,881 bytes → 400 G2_SIZE', 'E2E', async ({ page, rec }) => {
    await rejectedUI(page, rec, [{ name: n('5mb1.jpg'), size: MB5 + 1 }], 400, 'G2_SIZE');
  });
  tc('TC-G2-3', '5,242,879 bytes PNG → ACC · OK', 'E2E', async ({ page, rec }) => {
    await accepted(page, rec, [{ name: n('5mbm1.png'), size: MB5 - 1 }]);
  });
  tc('TC-G2-4', 'PDF → 400 G2_TYPE', 'E2E', async ({ page, rec }) => {
    await rejectedUI(page, rec, [{ name: 'receipt_i2_s21000_t21000.pdf', size: 100 }], 400, 'G2_TYPE');
  });
  tc('TC-G2-5', '.gif / no extension → 400 G2_TYPE', 'API', async ({ browser, rec }) => {
    const a = await rejectedAPI(rec, [{ name: 'i2_s21000_t21000.gif', size: 100 }], 400, 'G2_TYPE', { label: ' [gif]' });
    const b = await rejectedAPI(rec, ['i2_s21000_t21000'], 400, 'G2_TYPE', { label: ' [no ext]' });
    await card(rec, browser, 'POST /api/batches (staff1)', [`batch 1: i2_s21000_t21000.gif (100 B) → ${a.status} ${JSON.stringify(a.json)}`, `batch 2: i2_s21000_t21000 (69 B) → ${b.status} ${JSON.stringify(b.json)}`]);
  });
  tc('TC-G2-6', '0-byte file → 400 G2_EMPTY', 'E2E', async ({ page, rec }) => {
    await rejectedUI(page, rec, [{ name: n('empty.jpg'), size: 0 }], 400, 'G2_EMPTY');
  });
  tc('TC-G2-7', 'one PDF in the batch → whole batch 400 G2_TYPE', 'E2E', async ({ page, rec }) => {
    await rejectedUI(page, rec, [n('m1.jpg'), n('m2.png'), { name: 'receipt_m3.pdf', size: 100 }], 400, 'G2_TYPE');
    await noRow(rec, page, /_m1|_m2/, 'rows with _m1 or _m2');
  });
  tc('TC-G2-8', 'upper-case extensions → ACC(3) · OK', 'API', async ({ page, browser, rec }) => {
    const files = [n('up.JPEG'), n('up.PNG'), n('up.JPG')];
    const st = await api('staff1'), rv = await api('reviewer1');
    const resp = await submitApi(st, files);
    acc(rec, resp, 3);
    const w = await waitFinal(rv, ((resp.json && resp.json.items) || []).map(i => i.id));
    rec.check('WAIT', 'all FINAL', w.ok ? 'all FINAL' : 'timeout', w.ok);
    await as(page, 'reviewer1'); await openResults(page, 3);
    const rows = await rowsOf(page);
    for (const f of files) rec.check(`ROW(${f}) data-status`, 'OK', firstRow(rows, f) ? firstRow(rows, f).status : 'no row');
    await card(rec, browser, 'POST /api/batches (staff1)', [`files: ${files.join(' · ')}`, `→ ${resp.status} ${JSON.stringify(resp.json)}`]);
    await mark(page, files); await rec.shot(page, 'reviewer1 /results', 2.5);
    await st.dispose(); await rv.dispose();
  });
  tc('TC-G3-1', 'urgent 4 → ACC(4) · urgent=true · OK', 'E2E', async ({ page, rec }) => {
    await accepted(page, rec, range(4, k => n(`u4_${k}.jpg`)), { urgent: true });
  });
  tc('TC-G3-2', 'urgent 5 → ACC(5) · urgent=true · OK', 'E2E', async ({ page, rec }) => {
    await accepted(page, rec, range(5, k => n(`u5_${k}.jpg`)), { urgent: true });
  });
  tc('TC-G3-3', 'urgent 6 → 400 G3_URGENT_LIMIT', 'E2E', async ({ page, rec }) => {
    await rejectedUI(page, rec, range(6, k => n(`u6_${k}.jpg`)), 400, 'G3_URGENT_LIMIT', { urgent: true });
    await noRow(rec, page, /_u6_/, 'rows with _u6_');
  });
  tc('TC-G3-4', 'normal 6 → ACC(6) · urgent=false', 'E2E', async ({ page, rec }) => {
    const rows = await accepted(page, rec, range(6, k => n(`n6_${k}.jpg`)), { stdCheck: false });
    for (let k = 1; k <= 6; k++) { const r = firstRow(rows, n(`n6_${k}.jpg`)); rec.check(`ROW(n6_${k}) data-urgent`, 'false', r ? r.urgent : 'no row'); }
  });
  tc('TC-VAL-1', 'check order G1 → G3 → G2', 'API', async ({ browser, rec }) => {
    const a = await rejectedAPI(rec, [...range(30, k => `x_v1_${pad(k)}.jpg`), { name: 'x_v1.pdf', size: 100 }], 400, 'G1_TOO_MANY', { label: ' [31 + pdf]' });
    const b = await rejectedAPI(rec, [...range(5, k => `x_v2_${k}.jpg`), { name: 'x_v2.pdf', size: 100 }], 400, 'G3_URGENT_LIMIT', { urgent: true, label: ' [urgent 6 + pdf]' });
    await card(rec, browser, 'POST /api/batches (staff1)', [`batch 1: 30 jpg + x_v1.pdf (normal) → ${a.status} ${JSON.stringify(a.json)}`, `batch 2: 5 jpg + x_v2.pdf (urgent) → ${b.status} ${JSON.stringify(b.json)}`]);
  });
});

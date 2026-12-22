// RU-G8 · TEST-PLAN §4.7 · setup: reset → staff1 sends …_ovr.jpg and poison_…_ovr.jpg → WAIT (OK · ERROR)
// UI flow: reviewer1 → /results → override-open in the row → override-status → override-reason → override-submit
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, pause, submitUI, submitApi, waitFinal, openResults, rowsOf, mark, once, payload, Rec, loginUI, itemDetail, items, THAI } from '../lib/rr.mjs';
import { acc, firstRow } from '../lib/checks.mjs';

const OVR = 'i2_s21000_t21000_ovr.jpg', POV = 'poison_i2_s21000_t21000_ovr.jpg', Q = 'i2_s21000_t21000_q.jpg';

test.describe('RU-G8', () => {
  let setup;
  test.beforeAll(async ({ browser }) => {
    setup = await once('RU-G8', async () => {
      await reset();
      const page = await browser.newPage(); const rec = new Rec('RU-G8-setup', 'setup');
      await loginUI(page, 'staff1'); await page.goto('/submit');
      await page.getByTestId('submit-files').setInputFiles([OVR, POV].map(payload));
      const r = await submitUI(page, [], false, { goto: false });
      await page.getByTestId('submit-ok').waitFor({ timeout: 10000 }).catch(() => {});
      await rec.shot(page, `staff1 sent _ovr + poison_ovr → ${r.status}`, 1.2);
      const rv = await api('reviewer1'); const w = await waitFinal(rv, r.json.items.map(i => i.id)); await rv.dispose(); await page.close();
      return { r, wait: { ok: w.ok }, id: Object.fromEntries(r.json.items.map(i => [i.item, i.id])), frames: rec.frames };
    });
  });
  const statusOf = async f => { const rv = await api('reviewer1'); const d = await itemDetail(rv, setup.id[f]); await rv.dispose(); return d.json && d.json.item && d.json.item.status; };
  async function pre(rec, want) {                          // precondition · single-run prep = API overrides with reason abcdefghij
    const s = await statusOf(OVR);
    if (s === want) return;
    rec.mode = 'รันเดี่ยว'; rec.note(`precondition ROW(_ovr)=${s} ≠ ${want} → prep override to ${want} (abcdefghij)`);
    const rv = await api('reviewer1'); await rv.post(`/api/items/${setup.id[OVR]}/override`, { data: { status: want, reason: 'abcdefghij' } }); await rv.dispose();
  }
  // override through the dialog · returns the intercepted response
  async function overrideUI(page, rec, f, status, reason) {
    await as(page, 'reviewer1'); await openResults(page, 2);
    const row = page.locator(`[data-testid="result-row"][data-item="${f}"]`).first();
    await row.getByTestId('override-open').click();
    const dlg = page.getByTestId('override-dialog'); await dlg.waitFor();
    await page.getByTestId('override-status').selectOption(status);
    await page.getByTestId('override-reason').fill(reason);
    await rec.shot(page, `reviewer1 override ${f} → ${status} · reason "${reason}" (${[...reason.trim()].length} code points)`, 1.8);
    const [resp] = await Promise.all([
      page.waitForResponse(r => /\/api\/items\/\d+\/override$/.test(r.url()) && r.request().method() === 'POST'),
      page.getByTestId('override-submit').click(),
    ]);
    const out = { status: resp.status(), json: await resp.json().catch(() => null) };
    if (out.status !== 200) await page.getByTestId('override-error').waitFor({ timeout: 5000 }).catch(() => {});
    await rec.shot(page, `POST /api/items/<id>/override → ${out.status} ${out.json && out.json.error ? out.json.error : ''}`, 2);
    return out;
  }
  async function rowAfter(page, rec, f) {
    await as(page, 'reviewer1'); await openResults(page, 2);
    const r = firstRow(await rowsOf(page), f); await mark(page, [f]); await rec.shot(page, 'reviewer1 /results', 2);
    return r || {};
  }
  const head = rec => { rec.reuse(setup.frames); acc(rec, setup.r, 2, ' [setup]'); rec.check('setup WAIT', true, setup.wait.ok); };

  tc('TC-G8-1', 'reviewer1 · WARN · reason 9 chars → 400', 'E2E', async ({ page, rec }) => {
    head(rec);
    const o = await overrideUI(page, rec, OVR, 'WARN', 'abcdefghi');
    rec.check('HTTP', 400, o.status); rec.check('JSON error', 'G8_REASON_SHORT', o.json && o.json.error);
    const err = page.getByTestId('override-error'); const vis = await err.isVisible().catch(() => false); const t = vis ? await err.innerText() : '';
    rec.check('override-error visible · Thai', 'visible Thai', `${vis ? 'visible' : 'hidden'} ${t}`, vis && THAI.test(t));
    rec.check('ROW data-status', 'OK', (await rowAfter(page, rec, OVR)).status);
  });
  tc('TC-G8-2', 'reviewer1 · WARN · 10 chars → 200 · original OK', 'E2E', async ({ page, rec }) => {
    head(rec); await pre(rec, 'OK');
    const o = await overrideUI(page, rec, OVR, 'WARN', 'abcdefghij');
    rec.check('HTTP', 200, o.status);
    const r = await rowAfter(page, rec, OVR);
    rec.check('ROW data-status', 'WARN', r.status); rec.check('ROW data-original-status', 'OK', r.original);
  });
  tc('TC-G8-3', 'reviewer1 · OK · 11 chars → 200', 'E2E', async ({ page, rec }) => {
    head(rec); await pre(rec, 'WARN');
    const o = await overrideUI(page, rec, OVR, 'OK', 'abcdefghijk');
    rec.check('HTTP', 200, o.status);
    const r = await rowAfter(page, rec, OVR);
    rec.check('ROW data-status', 'OK', r.status); rec.check('ROW data-original-status', 'OK', r.original);
  });
  tc('TC-G8-4', 'reviewer1 · ALERT · ยอดผิดค่ะ (9 code points) → 400', 'E2E', async ({ page, rec }) => {
    head(rec);
    const o = await overrideUI(page, rec, OVR, 'ALERT', 'ยอดผิดค่ะ');
    rec.check('HTTP', 400, o.status); rec.check('JSON error', 'G8_REASON_SHORT', o.json && o.json.error);
    rec.check('ROW data-status', 'OK', (await rowAfter(page, rec, OVR)).status);
  });
  tc('TC-G8-5', 'reviewer1 · ALERT · ยอดผิดครับ (10 code points) → 200', 'E2E', async ({ page, rec }) => {
    head(rec); await pre(rec, 'OK');
    const o = await overrideUI(page, rec, OVR, 'ALERT', 'ยอดผิดครับ');
    rec.check('HTTP', 200, o.status);
    const r = await rowAfter(page, rec, OVR);
    rec.check('ROW data-status', 'ALERT', r.status); rec.check('ROW data-original-status', 'OK', r.original);
  });
  async function apiOverride(user, f, status, reason) {
    const c = await api(user); const r = await c.post(`/api/items/${setup.id[f]}/override`, { data: { status, reason } });
    const out = { status: r.status(), json: await r.json().catch(() => null) }; await c.dispose(); return out;
  }
  tc('TC-G8-6', 'reason "  abcdefghi  " (9 after trim) → 400', 'API', async ({ browser, rec }) => {
    head(rec);
    const o = await apiOverride('reviewer1', OVR, 'OK', '  abcdefghi  ');
    rec.check('HTTP', 400, o.status); rec.check('JSON error', 'G8_REASON_SHORT', o.json && o.json.error);
    rec.check('item.status', 'ALERT', await statusOf(OVR));
    await rec.card(browser, { heading: 'POST /api/items/<id>/override (reviewer1)', body: `{"status":"OK","reason":"  abcdefghi  "}\n→ HTTP ${o.status} ${JSON.stringify(o.json)}` });
  });
  tc('TC-G8-7', 'reasons "ok" and "แก้แล้ว" → 400', 'API', async ({ browser, rec }) => {
    head(rec);
    const a = await apiOverride('reviewer1', OVR, 'OK', 'ok'), b = await apiOverride('reviewer1', OVR, 'OK', 'แก้แล้ว');
    rec.check('"ok" → HTTP 400 G8_REASON_SHORT', [400, 'G8_REASON_SHORT'], [a.status, a.json && a.json.error]);
    rec.check('"แก้แล้ว" → HTTP 400 G8_REASON_SHORT', [400, 'G8_REASON_SHORT'], [b.status, b.json && b.json.error]);
    await rec.card(browser, { heading: 'POST /api/items/<id>/override (reviewer1)', body: `reason "ok" → ${a.status} ${JSON.stringify(a.json)}\nreason "แก้แล้ว" → ${b.status} ${JSON.stringify(b.json)}` });
  });
  tc('TC-G8-8', 'staff1 cannot override (UI 0 buttons · API 403)', 'E2E + API', async ({ page, rec }) => {
    head(rec);
    await as(page, 'staff1'); await openResults(page, 2);
    rec.check('override-open buttons on staff1 /results', 0, await page.getByTestId('override-open').count());
    await mark(page, [OVR]); await rec.shot(page, 'staff1 /results (no แก้ผล column)', 2);
    const o = await apiOverride('staff1', OVR, 'WARN', 'abcdefghij');
    rec.check('API HTTP', 403, o.status); rec.check('JSON error', 'FORBIDDEN', o.json && o.json.error);
    rec.check('item.status', 'ALERT', await statusOf(OVR));
  });
  tc('TC-G8-9', 'admin1 cannot override (API 403)', 'API', async ({ browser, rec }) => {
    head(rec);
    const o = await apiOverride('admin1', OVR, 'WARN', 'abcdefghij');
    rec.check('API HTTP', 403, o.status);
    rec.check('item.status', 'ALERT', await statusOf(OVR));
    await rec.card(browser, { heading: 'POST /api/items/<id>/override (admin1)', body: `→ HTTP ${o.status} ${JSON.stringify(o.json)}` });
  });
  tc('TC-G8-10', 'reviewer1 · poison_ovr ERROR → INVALID', 'E2E', async ({ page, rec }) => {
    head(rec);
    const o = await overrideUI(page, rec, POV, 'INVALID', 'abcdefghij');
    rec.check('HTTP', 200, o.status);
    const r = await rowAfter(page, rec, POV);
    rec.check('ROW data-status', 'INVALID', r.status); rec.check('ROW data-original-status', 'ERROR', r.original);
  });
  tc('TC-G8-11', 'not FINAL (QUEUED) → button disabled · API 400 NOT_FINAL', 'E2E + API', async ({ page, rec }) => {
    head(rec);
    await pause(true);
    try {
      const st = await api('staff1'); const r = await submitApi(st, [Q]); await st.dispose();
      acc(rec, r, 1, ' [_q.jpg]');
      await as(page, 'reviewer1'); await openResults(page, 3);
      const btn = page.locator(`[data-testid="result-row"][data-item="${Q}"]`).first().getByTestId('override-open');
      rec.check('override-open of _q has attribute disabled', true, (await btn.getAttribute('disabled')) !== null);
      await mark(page, [Q]); await rec.shot(page, 'reviewer1 /results · _q QUEUED (button disabled)', 2.5);
      const c = await api('reviewer1'); const o = await c.post(`/api/items/${r.json.items[0].id}/override`, { data: { status: 'OK', reason: 'abcdefghij' } });
      rec.check('API HTTP 400 NOT_FINAL', [400, 'NOT_FINAL'], [o.status(), (await o.json().catch(() => ({}))).error]); await c.dispose();
    } finally { await pause(false); }
  });
  tc('TC-G8-12', 'override history of _ovr (3 entries)', 'API', async ({ browser, rec }) => {
    head(rec);
    const rv = await api('reviewer1'); const d = await itemDetail(rv, setup.id[OVR]); await rv.dispose();
    const ov = (d.json && d.json.overrides) || [];
    rec.check('overrides (old → new, reason)', [['OK', 'WARN', 'abcdefghij'], ['WARN', 'OK', 'abcdefghijk'], ['OK', 'ALERT', 'ยอดผิดครับ']], ov.map(o => [o.old_status, o.new_status, o.reason]));
    rec.check('every by = reviewer1', true, ov.length > 0 && ov.every(o => o.by === 'reviewer1'));
    rec.check('every at ~ ISO UTC', true, ov.length > 0 && ov.every(o => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(o.at)));
    rec.check('item.original_status', 'OK', d.json && d.json.item && d.json.item.original_status);
    rec.check('raw.text contains "total"', true, !!(d.json && d.json.raw && String(d.json.raw.text).includes('"total"')));
    await rec.card(browser, { heading: `GET /api/items/${setup.id[OVR]} (reviewer1)`, body: JSON.stringify({ item: d.json && d.json.item, overrides: ov }, null, 1) });
  });
});

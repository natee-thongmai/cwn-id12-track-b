// RU-REP-A … RU-REP-E · TEST-PLAN §4.8 · reviewer1 /report · D = today Asia/Bangkok
// files: OK i2_s21000_t21000_okNNN · WARN i2_s500000_t500000_wNNN · ALERT i0_s0_t21000_aNNN · INVALID i2_s21000_t0_vNNN · ERROR poison_i2_s21000_t21000_eNNN
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, submitUI, waitFinal, openResults, mark, once, range, pad, payload, Rec, loginUI, reportRow, bangkokToday, bangkokYesterday, sh, REPO, sleep } from '../lib/rr.mjs';
import { acc } from '../lib/checks.mjs';

const F = {
  ok: k => `i2_s21000_t21000_ok${pad(k, 3)}.jpg`, w: k => `i2_s500000_t500000_w${pad(k, 3)}.jpg`, a: k => `i0_s0_t21000_a${pad(k, 3)}.jpg`,
  v: k => `i2_s21000_t0_v${pad(k, 3)}.jpg`, e: k => `poison_i2_s21000_t21000_e${pad(k, 3)}.jpg`,
};
const seq = (kind, from, n) => range(n, j => F[kind](from + j - 1));

// send `files` as staff `user` through /submit in chunks (WAIT each chunk before the next · G6 guard)
async function sendAll(browser, rec, user, files, chunks) {
  const page = await browser.newPage(); await loginUI(page, user);
  const rv = await api('reviewer1'); const out = []; let i = 0;
  for (const n of chunks) {
    const part = files.slice(i, i + n); i += n;
    await page.goto('/submit'); await page.getByTestId('submit-files').setInputFiles(part.map(payload));
    const r = await submitUI(page, [], false, { goto: false });
    await page.getByTestId('submit-ok').waitFor({ timeout: 10000 }).catch(() => {});
    const w = await waitFinal(rv, ((r.json && r.json.items) || []).map(x => x.id), 120000);
    out.push({ r, n, ok: w.ok });
    if (out.length === 1 || i >= files.length) await rec.shot(page, `${user} /submit · ${n} files → ${r.status} (batch ${out.length}/${chunks.length})`, 1.2);
  }
  await rv.dispose(); await page.close();
  return out;
}
async function openReport(page, date) {
  await as(page, 'reviewer1'); await page.goto('/report');
  await page.getByTestId('report-date').waitFor();
  if (date) await page.getByTestId('report-date').fill(date);
  await page.waitForFunction(d => { const r = document.querySelectorAll('[data-testid="report-row"]'); return r.length >= 2 && [...r].every(x => x.dataset.date === d); }, date || (await page.getByTestId('report-date').inputValue()), { timeout: 15000 }).catch(() => {});
  await sleep(1100);
}
const rrCheck = (rec, row, unit, want) => {
  for (const [k, v] of Object.entries(want)) rec.check(`RR(${unit}) data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}`, v, row ? row[k] ?? null : 'no row');
};
async function overrideItem(page, rec, f, status) {
  await as(page, 'reviewer1'); await openResults(page);
  const row = page.locator(`[data-testid="result-row"][data-item="${f}"]`).first();
  await row.getByTestId('override-open').click();
  await page.getByTestId('override-status').selectOption(status);
  await page.getByTestId('override-reason').fill('abcdefghij');
  await mark(page, [f]); await rec.shot(page, `reviewer1 override ${f} → ${status} (abcdefghij)`, 1.5);
  const [resp] = await Promise.all([page.waitForResponse(r => /\/override$/.test(r.url())), page.getByTestId('override-submit').click()]);
  rec.check(`override ${f} → ${status} HTTP`, 200, resp.status());
}
const setupFrames = s => s.frames;
function accAll(rec, sent) { sent.forEach((x, i) => { acc(rec, x.r, x.n, ` [batch ${i + 1}]`); }); rec.check('WAIT every batch', true, sent.every(x => x.ok)); }

test.describe('RU-REP-A', () => {
  let s; const D = bangkokToday(), Dm1 = bangkokYesterday();
  const U2 = [...seq('ok', 101, 8), ...seq('w', 101, 2), ...seq('v', 101, 3), ...seq('e', 101, 1)];
  const U1 = [...seq('ok', 1, 4), ...seq('w', 1, 1)];
  async function setupA(browser) {
    await reset(); const rec = new Rec('RU-REP-A-setup', 'setup');
    const a = await sendAll(browser, rec, 'staff2', U2, [14]);
    const b = await sendAll(browser, rec, 'staff1', U1, [5]);
    return { sent: [...a, ...b], frames: rec.frames };
  }
  test.beforeAll(async ({ browser }) => { s = await once('RU-REP-A', () => setupA(browser)); });
  const head = rec => { rec.reuse(setupFrames(s)); accAll(rec, s.sent); };

  tc('TC-G10-2', 'U2 OK 8 · WARN 2 → 80.0 · not red', 'E2E', async ({ page, rec }) => {
    head(rec); await openReport(page); await rec.shot(page, `reviewer1 /report · ${D}`, 3);
    rrCheck(rec, await reportRow(page, 'U2'), 'U2', { okRate: '80.0', alert: 'none' });
  });
  tc('TC-G9-1', 'U2 counts 14/8/2/0/3/1 · U1 total 5', 'E2E', async ({ page, rec }) => {
    head(rec); await openReport(page); await rec.shot(page, `reviewer1 /report · ${D}`, 3);
    rrCheck(rec, await reportRow(page, 'U2'), 'U2', { total: '14', nOk: '8', nWarn: '2', nAlert: '0', nInvalid: '3', nError: '1', okRate: '80.0' });
    rrCheck(rec, await reportRow(page, 'U1'), 'U1', { total: '5', okRate: '80.0' });
  });
  let csv = null;
  async function download(page, rec) {
    await openReport(page);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('report-export-csv').click()]);
    const p = await dl.path(); const fs = await import('node:fs');
    csv = { name: dl.suggestedFilename(), text: fs.readFileSync(p, 'utf8') };
    rec.log(csv.text);
    return csv;
  }
  tc('TC-G11-1', 'CSV file name and header', 'E2E', async ({ page, browser, rec }) => {
    head(rec); const c = await download(page, rec); await rec.shot(page, 'reviewer1 /report · ดาวน์โหลด CSV', 2);
    rec.check('file name', `report-${D}.csv`, c.name);
    rec.check('line 1', 'date,unit,total,ok,warn,alert,invalid,error,ok_rate', c.text.split('\n')[0]);
    await rec.card(browser, { heading: `downloaded ${c.name}`, body: c.text });
  });
  tc('TC-G11-2', 'CSV rows = report-row', 'E2E', async ({ page, browser, rec }) => {
    head(rec); const c = csv || await download(page, rec); await openReport(page);
    const lines = c.text.split('\n');
    rec.check('line 2', `${D},U1,5,4,1,0,0,0,80.0`, lines[1]); rec.check('line 3', `${D},U2,14,8,2,0,3,1,80.0`, lines[2]);
    for (const line of lines.slice(1, 3)) {
      const [, unit, total, ok, warn, alert, invalid, error, rate] = line.split(',');
      const r = await reportRow(page, unit) || {};
      rec.check(`CSV ${unit} = RR(${unit})`, [r.total, r.nOk, r.nWarn, r.nAlert, r.nInvalid, r.nError, r.okRate], [total, ok, warn, alert, invalid, error, rate]);
    }
    rec.check('no non-empty line 4+', 0, lines.slice(3).filter(Boolean).length);
    await rec.shot(page, 'reviewer1 /report', 2); await rec.card(browser, { heading: `${c.name} vs report-row`, body: c.text });
  });
  tc('TC-G9-7', 'bangkokDate boundary · report-date = D', 'E2E + UNIT', async ({ page, browser, rec }) => {
    head(rec);
    const cmd = `node --input-type=module -e "import {bangkokDate} from '${REPO}/hw/app/web/lib/rules.mjs'; console.log(bangkokDate('2026-12-20T16:59:59.999Z')); console.log(bangkokDate('2026-12-20T17:00:00.000Z'))"`;
    const r = sh(cmd, { cwd: REPO });
    const [a, b] = r.stdout.trim().split('\n');
    rec.check('bangkokDate(2026-12-20T16:59:59.999Z)', '2026-12-20', a); rec.check('bangkokDate(2026-12-20T17:00:00.000Z)', '2026-12-21', b);
    await rec.card(browser, { heading: 'UNIT bangkokDate (hw/app/web/lib/rules.mjs)', body: `$ ${cmd}\n${r.out}` });
    await openReport(page); rec.check('report-date input.value', D, await page.getByTestId('report-date').inputValue());
    await rec.shot(page, 'reviewer1 /report opens on today (Asia/Bangkok)', 2);
  });
  tc('TC-G9-8', 'report-date D − 1 → 2 rows · 0 · NA · none', 'E2E', async ({ page, rec }) => {
    head(rec); await openReport(page, Dm1); await rec.shot(page, `reviewer1 /report · ${Dm1}`, 3);
    rec.check('report-row count', 2, await page.getByTestId('report-row').count());
    for (const u of ['U1', 'U2']) rrCheck(rec, await reportRow(page, u), u, { total: '0', okRate: 'NA', alert: 'none' });
  });
  async function csvApi(date) { const c = await api('reviewer1'); const r = await c.get(`/api/report.csv?date=${date}`); const t = await r.text(); await c.dispose(); return { status: r.status(), text: t }; }
  tc('TC-G11-4', 'CSV of D − 1 → 0 rows · NA', 'API', async ({ browser, rec }) => {
    head(rec); const r = await csvApi(Dm1); const l = r.text.split('\n');
    rec.check('line 2', `${Dm1},U1,0,0,0,0,0,0,NA`, l[1]); rec.check('line 3', `${Dm1},U2,0,0,0,0,0,0,NA`, l[2]);
    await rec.card(browser, { heading: `GET /api/report.csv?date=${Dm1} → ${r.status}`, body: r.text });
  });
  tc('TC-G9-4', 'override U1 ok001 OK → WARN → 60.0 · red', 'E2E', async ({ page, rec }) => {
    head(rec);
    await openReport(page); let u1 = await reportRow(page, 'U1');
    if (!u1 || u1.nOk !== '4') { rec.mode = 'รันเดี่ยว'; rec.note(`precondition RR(U1) n-ok=${u1 && u1.nOk} ≠ 4 → RU setup again`); s = await setupA(page.context().browser()); await openReport(page); u1 = await reportRow(page, 'U1'); }
    await rec.shot(page, 'before override', 1.5);
    rrCheck(rec, u1, 'U1 before', { okRate: '80.0', alert: 'none' });
    await overrideItem(page, rec, F.ok(1), 'WARN');
    await openReport(page); await rec.shot(page, 'reviewer1 /report reloaded', 3);
    rrCheck(rec, await reportRow(page, 'U1'), 'U1', { okRate: '60.0', alert: 'red', nOk: '3', nWarn: '2' });
  });
  tc('TC-G11-3', 'CSV of D after TC-G9-4 → U1 5,3,2 · 60.0', 'API', async ({ browser, rec }) => {
    head(rec); const r = await csvApi(D);
    rec.check('U1 line', `${D},U1,5,3,2,0,0,0,60.0`, r.text.split('\n').find(l => l.split(',')[1] === 'U1') || null);
    await rec.card(browser, { heading: `GET /api/report.csv?date=${D} → ${r.status}`, body: r.text });
  });
  tc('TC-G9-5', 'override U2 v101 INVALID → OK → 81.8', 'E2E', async ({ page, rec }) => {
    head(rec);
    await openReport(page); const u2 = await reportRow(page, 'U2');
    if (!u2 || u2.nInvalid !== '3') rec.note(`precondition RR(U2) n-invalid=${u2 && u2.nInvalid} ≠ 3`);
    rec.check('precondition RR(U2) data-n-invalid', '3', u2 && u2.nInvalid);
    await overrideItem(page, rec, F.v(101), 'OK');
    await openReport(page); await rec.shot(page, 'reviewer1 /report reloaded', 3);
    rrCheck(rec, await reportRow(page, 'U2'), 'U2', { okRate: '81.8', nOk: '9', nInvalid: '2', total: '14' });
  });
});

for (const [ru, id, title, files, chunks, unit, want] of [
  ['RU-REP-B', 'TC-G10-1', 'U1 OK 107 · WARN 27 → 79.9 · red', [...seq('ok', 1, 107), ...seq('w', 1, 27)], [30, 30, 30, 30, 14], 'U1', { okRate: '79.9', alert: 'red', total: '134' }],
  ['RU-REP-C', 'TC-G10-3', 'U1 OK 109 · WARN 27 → 80.1 · not red', [...seq('ok', 1, 109), ...seq('w', 1, 27)], [30, 30, 30, 30, 16], 'U1', { okRate: '80.1', alert: 'none', total: '136' }],
  ['RU-REP-D', 'TC-G9-2', 'U1 OK 3 · ALERT 1 → 75.0 · red', [...seq('ok', 1, 3), ...seq('a', 1, 1)], [4], 'U1', { okRate: '75.0', alert: 'red', nAlert: '1' }],
  ['RU-REP-E', 'TC-G9-3', 'U1 INVALID 2 → NA · U2 none', [...seq('v', 1, 2)], [2], 'U1', { okRate: 'NA', alert: 'none', nInvalid: '2' }],
]) {
  test.describe(ru, () => {
    let s;
    test.beforeAll(async ({ browser }) => {
      s = await once(ru, async () => { await reset(); const rec = new Rec(`${ru}-setup`, 'setup'); const sent = await sendAll(browser, rec, 'staff1', files, chunks); return { sent, frames: rec.frames }; });
    });
    tc(id, title, 'E2E', async ({ page, rec }) => {
      rec.reuse(s.frames); accAll(rec, s.sent);
      await openReport(page); await rec.shot(page, `reviewer1 /report · ${bangkokToday()}`, 3);
      rrCheck(rec, await reportRow(page, unit), unit, want);
      if (id === 'TC-G9-3') {
        rrCheck(rec, await reportRow(page, 'U2'), 'U2', { okRate: 'NA', alert: 'none', total: '0' });
        rec.check('report-row count', 2, await page.getByTestId('report-row').count());
      }
    });
  });
}

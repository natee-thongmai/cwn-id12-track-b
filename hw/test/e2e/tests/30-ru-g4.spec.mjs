// RU-G4-1 … RU-G4-5 · TEST-PLAN §4.4 · each RU: reset → PAUSE → batches in table order via /submit (staff1) → RESUME → WAIT
// SEQ = data-item ordered by Number(data-seq) on reviewer1 /results · data-seq must be 1..N after the reset
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, pause, submitUI, waitFinal, openResults, rowsOf, once, range, pad, payload, Rec, loginUI } from '../lib/rr.mjs';
import { acc, seqOf, seqContiguous } from '../lib/checks.mjs';

const N = k => `i2_s21000_t21000_n${pad(k)}.jpg`, U = k => `i2_s21000_t21000_u${pad(k)}.jpg`;
const short = item => item.replace('i2_s21000_t21000_', '').replace('.jpg', '');
const CASES = [
  ['TC-G4-1', 'normal n01–n10 · urgent u01–u05 · urgent u06–u10 (V9)', [[range(10, N), false], [range(5, U), true], [range(5, k => U(k + 5)), true]],
    'u01 u02 u03 u04 n01 u05 u06 u07 u08 n02 u09 u10 n03 n04 n05 n06 n07 n08 n09 n10'],
  ['TC-G4-2', 'normal n01 n02 · urgent u01–u04', [[range(2, N), false], [range(4, U), true]], 'u01 u02 u03 u04 n01 n02'],
  ['TC-G4-3', 'normal n01 n02 · urgent u01–u05', [[range(2, N), false], [range(5, U), true]], 'u01 u02 u03 u04 n01 u05 n02'],
  ['TC-G4-4', 'urgent u01–u05 · urgent u06–u10 (no normal)', [[range(5, U), true], [range(5, k => U(k + 5)), true]], 'u01 u02 u03 u04 u05 u06 u07 u08 u09 u10'],
  ['TC-G4-5', 'normal n01–n03 (no urgent)', [[range(3, N), false]], 'n01 n02 n03'],
];

for (const [id, title, batches, want] of CASES) {
  test.describe(`RU-${id.slice(3)}`, () => {
    let setup;
    test.beforeAll(async ({ browser }) => {
      setup = await once(`RU-${id.slice(3)}`, async () => {
        await reset();
        const p = await pause(true);
        const page = await browser.newPage();
        const rec = new Rec(`${id}-setup`, 'setup');
        await loginUI(page, 'staff1');
        const resps = [];
        for (const [files, urgent] of batches) {
          await page.goto('/submit');
          await page.getByTestId('submit-files').setInputFiles(files.map(payload));
          if (urgent) await page.getByTestId('submit-urgent').check();
          const r = await submitUI(page, [], false, { goto: false });
          resps.push({ r, n: files.length, urgent });
          await page.getByTestId('submit-ok').waitFor({ timeout: 10000 }).catch(() => {});
          await rec.shot(page, `PAUSE · staff1 sent ${files.length} ${urgent ? 'ด่วน' : 'ปกติ'} (${short(files[0])}–${short(files[files.length - 1])}) → ${r.status}`, 1.2);
        }
        const q = await pause(false);
        const rv = await api('reviewer1');
        const ids = resps.flatMap(x => ((x.r.json && x.r.json.items) || []).map(i => i.id));
        const w = await waitFinal(rv, ids);
        await rv.dispose(); await page.close();
        return { pause: p, resume: q, resps, wait: { ok: w.ok, ms: w.ms }, frames: rec.frames };
      });
    });
    tc(id, title, 'E2E', async ({ page, rec }) => {
      rec.reuse(setup.frames);
      rec.check('PAUSE → 200 {"paused":true}', { status: 200, json: { paused: true } }, setup.pause);
      setup.resps.forEach((x, i) => acc(rec, x.r, x.n, ` [batch ${i + 1}]`));
      rec.check('RESUME → 200 {"paused":false}', { status: 200, json: { paused: false } }, setup.resume);
      rec.check('WAIT', 'all FINAL', setup.wait.ok ? `all FINAL in ${(setup.wait.ms / 1000).toFixed(1)} s` : 'timeout', setup.wait.ok);
      await as(page, 'reviewer1');
      const total = want.split(' ').length;
      await openResults(page, total);
      const rows = await rowsOf(page);
      rec.check('SEQ (items ordered by data-seq)', want, seqOf(rows).map(r => short(r.item)).join(' '));
      seqContiguous(rec, rows);
      if (id === 'TC-G4-5') { const r = rows.find(x => x.item === N(1)); rec.check('ROW(n01) data-seq', '1', r ? r.seq : 'no row'); }
      // frame: rows sorted by seq (the page lists newest first, so show the seq column next to each item)
      await page.evaluate(() => { const tb = document.querySelector('tbody'); [...tb.children].sort((a, b) => Number(a.dataset.seq) - Number(b.dataset.seq)).forEach(r => tb.appendChild(r)); window.scrollTo(0, 0); });
      await rec.shot(page, 'reviewer1 /results sorted by data-seq (ลำดับหยิบ)', 3);
    });
  });
}

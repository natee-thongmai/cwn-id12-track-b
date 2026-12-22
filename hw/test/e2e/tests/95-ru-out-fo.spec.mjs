// RU-OUT → RU-TAPI3 → RU-FO · TEST-PLAN §4.10 · these restart or stop services, so they run last
// docker compose runs in RR_APP with COMPOSE_PROJECT_NAME of the stack under test (TEST-PLAN §2: round A = /tmp/rr-clean/hw/app)
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, pause, submitUI, waitFinal, openResults, rowsOf, mark, range, pad, payload, items, BASE, KEY, sleep, sh, waitHealth } from '../lib/rr.mjs';
import { acc, seqContiguous } from '../lib/checks.mjs';

const n = s => `i2_s21000_t21000_${s}.jpg`;
async function sendUI(page, files) {
  await as(page, 'staff1'); await page.goto('/submit');
  await page.getByTestId('submit-files').setInputFiles(files.map(payload));
  const r = await submitUI(page, [], false, { goto: false });
  await page.getByTestId('submit-ok').waitFor({ timeout: 10000 }).catch(() => {});
  return r;
}
async function upstreams(page) {
  await as(page, 'admin1'); await page.goto('/telemetry'); await sleep(1500);
  return Object.fromEntries(await page.$$eval('[data-testid="upstream-row"]', els => els.map(e => [e.dataset.upstream, e.dataset.state])));
}

test.describe('RU-OUT', () => {
  tc('TC-OUT-1', 'queued items survive docker compose restart web', 'SYS + E2E', async ({ page, browser, rec }) => {
    await reset(); await pause(true);
    const files = range(5, k => n(`dur${k}`));
    const r = await sendUI(page, files); acc(rec, r, 5); await rec.shot(page, `PAUSE · staff1 sent dur1–dur5 → ${r.status}`, 1.5);
    const rs = sh('docker compose restart web');
    const h = await waitHealth(120);
    rec.check('docker compose restart web exit', 0, rs.code);
    rec.check('health 200 ≤ 120 s after restart', '≤ 120 s', h === null ? 'timeout' : `${h.toFixed(1)} s`, h !== null);
    await rec.card(browser, { heading: 'SYS restart', body: `$ docker compose restart web\n${rs.out}\nexit ${rs.code}\nhealth 200 after ${h} s` , hold: 2 });
    await as(page, 'reviewer1'); await openResults(page, 5);
    const q = (await rowsOf(page)).filter(x => files.includes(x.item));
    rec.check('after restart before RESUME: 5 rows QUEUED', ['QUEUED', 'QUEUED', 'QUEUED', 'QUEUED', 'QUEUED'], q.map(x => x.status));
    await mark(page, files); await rec.shot(page, 'after restart · 5 rows QUEUED', 2);
    await pause(false);
    const rv = await api('reviewer1'); const w = await waitFinal(rv, r.json.items.map(i => i.id)); await rv.dispose();
    rec.check('WAIT', true, w.ok);
    await openResults(page, 5); const rows = (await rowsOf(page)).filter(x => files.includes(x.item));
    rec.check('5 rows OK · attempts 1', Array(5).fill(['OK', '1']), rows.map(x => [x.status, x.attempts]));
    seqContiguous(rec, rows);
    await mark(page, files); await rec.shot(page, 'after RESUME · 5 rows OK', 2);
  });
});

test.describe('RU-TAPI3', () => {
  tc('TC-TAPI-3', 'ENABLE_TEST_API=0 → 404 TEST_API_DISABLED', 'SYS', async ({ browser, rec }) => {
    let body = '';
    try {
      const up = sh('ENABLE_TEST_API=0 docker compose up -d web');
      body += `$ ENABLE_TEST_API=0 docker compose up -d web\n${up.out}\nexit ${up.code}\n`;
      const h = await waitHealth(180); body += `health 200 after ${h} s\n`;
      const r = await fetch(`${BASE}/api/test/reset`, { method: 'POST', headers: { 'X-Test-Key': KEY } });
      const j = await r.json().catch(() => null);
      body += `POST /api/test/reset (X-Test-Key: hw-test-key) → ${r.status} ${JSON.stringify(j)}\n`;
      rec.check('HTTP', 404, r.status); rec.check('JSON error', 'TEST_API_DISABLED', j && j.error);
    } finally {
      const back = sh('docker compose up -d web'); const h2 = await waitHealth(180);
      body += `cleanup: $ docker compose up -d web (exit ${back.code}) · health 200 after ${h2} s\n`;
      const t = await fetch(`${BASE}/api/test/reset`, { method: 'POST', headers: { 'X-Test-Key': KEY } }).then(x => x.status).catch(() => 0);
      body += `cleanup check: POST /api/test/reset → ${t}`;
      rec.note(`cleanup: test API back = ${t === 200}`);
    }
    await rec.card(browser, { heading: 'SYS RU-TAPI3', body, hold: 4 });
  });
});

test.describe('RU-FO', () => {
  test.afterAll(async () => {                                // cleanup even when a TC failed
    sh('docker compose start mock-ai-1');
    for (let i = 0; i < 30; i++) {
      const a = await api('admin1'); const j = await (await a.get('/api/telemetry')).json(); await a.dispose();
      if (j.upstreams.every(u => u.state !== 'down')) break;
      const st = await api('staff1'); const { submitApi } = await import('../lib/rr.mjs'); await submitApi(st, [n('fo_cleanup')]); await st.dispose();
      await sleep(2000);
    }
  });
  tc('TC-FO-1', 'stop mock-ai-1 → 20 items all OK (V16)', 'SYS + E2E', async ({ page, browser, rec }) => {
    await reset();
    const pre = await upstreams(page);
    rec.check('precondition: both upstream rows up', { '127.0.0.1:8001': 'up', '127.0.0.1:8002': 'up' }, pre);
    const s = sh('docker compose stop mock-ai-1'); rec.check('docker compose stop mock-ai-1 exit', 0, s.code);
    await rec.card(browser, { heading: 'SYS', body: `$ docker compose stop mock-ai-1\n${s.out}\nexit ${s.code}\n(wait 10 s)`, hold: 1.5 });
    await sleep(10000);
    const files = range(20, k => n(`fo${pad(k)}`));
    const r = await sendUI(page, files); acc(rec, r, 20);
    const rv = await api('reviewer1'); const w = await waitFinal(rv, r.json.items.map(i => i.id)); await rv.dispose();
    rec.check('20 rows FINAL ≤ 60 s', '≤ 60 s', w.ok ? `${(w.ms / 1000).toFixed(1)} s` : 'timeout', w.ok);
    await as(page, 'reviewer1'); await openResults(page, 20);
    const rows = (await rowsOf(page)).filter(x => files.includes(x.item));
    rec.check('statuses of the 20 rows', Array(20).fill('OK'), rows.map(x => x.status));
    await mark(page, files.slice(0, 6)); await rec.shot(page, 'reviewer1 /results · 20 rows (mock-ai-1 stopped)', 2.5);
  });
  tc('TC-TEL-2', 'telemetry: 8002 down while stopped · up after start', 'E2E', async ({ page, browser, rec }) => {
    const ps = sh("docker compose ps --format '{{.Service}} {{.State}}'");
    if (/mock-ai-1 running/.test(ps.stdout)) { rec.mode = 'รันเดี่ยว'; rec.note('mock-ai-1 was running → single-run prep: stop mock-ai-1 + 2 items'); sh('docker compose stop mock-ai-1'); const st = await api('staff1'); const { submitApi } = await import('../lib/rr.mjs'); await submitApi(st, [n('fo_prep1'), n('fo_prep2')]); await st.dispose(); await sleep(3000); }
    const st1 = await upstreams(page);
    rec.check('while stopped: 8002 down · 8001 up', { '127.0.0.1:8001': 'up', '127.0.0.1:8002': 'down' }, st1);
    await rec.shot(page, 'admin1 /telemetry · mock-ai-1 stopped', 2.5);
    const s = sh('docker compose start mock-ai-1'); rec.check('docker compose start mock-ai-1 exit', 0, s.code);
    await rec.card(browser, { heading: 'SYS', body: `$ docker compose start mock-ai-1\n${s.out}\nexit ${s.code}\n(wait 35 s)`, hold: 1.5 });
    await sleep(35000);
    const files = range(10, k => n(`fb${pad(k)}`));
    const r = await sendUI(page, files); acc(rec, r, 10);
    const rv = await api('reviewer1'); const w = await waitFinal(rv, r.json.items.map(i => i.id)); await rv.dispose();
    rec.check('WAIT', true, w.ok);
    const t0 = Date.now(); let st2 = {};
    while (Date.now() - t0 < 60000) { st2 = await upstreams(page); if (st2['127.0.0.1:8002'] === 'up') break; await sleep(2000); }
    rec.check('8002 up ≤ 60 s after WAIT', 'up', st2['127.0.0.1:8002'] || null);
    await rec.shot(page, 'admin1 /telemetry · mock-ai-1 started again', 2.5);
  });
});

// RU เดี่ยว · TEST-PLAN §4.10 · every TC: reset first, then the steps of its row
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, pause, submitUI, submitApi, waitFinal, openResults, rowsOf, mark, range, pad, payload, items, BASE, PASS, sleep, sh, REPO, logLines, ridInLog, gitShort, THAI } from '../lib/rr.mjs';
import { acc, std, firstRow } from '../lib/checks.mjs';
import { request as pwRequest } from '@playwright/test';

const n = s => `i2_s21000_t21000_${s}.jpg`;
async function sendUI(page, files, urgent = false) {
  await as(page, 'staff1'); await page.goto('/submit');
  await page.getByTestId('submit-files').setInputFiles(files.map(payload));
  if (urgent) await page.getByTestId('submit-urgent').check();
  const r = await submitUI(page, [], false, { goto: false });
  await page.getByTestId('submit-ok').waitFor({ timeout: 10000 }).catch(() => {});
  return r;
}
const STAMP_RE = /^hw-12b-[a-z0-9]{6} · mock · [0-9a-f]{7} · \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

test.describe('RU-single', () => {
  tc('TC-BLD-1', 'build-stamp on every page (tag · mock · commit · server UTC)', 'E2E', async ({ page, rec }) => {
    await reset();
    const head = gitShort();
    rec.note(`git rev-parse --short=7 HEAD of ${REPO} = ${head}`);
    for (const [user, path, label] of [[null, '/login', '/login'], ['staff1', '/report', '403 page (staff1 /report)'], ['staff1', '/submit', '/submit'],
      ['reviewer1', '/results', '/results'], ['reviewer1', '/report', '/report'], ['admin1', '/telemetry', '/telemetry']]) {
      if (user) await as(page, user); else await page.context().clearCookies();
      await page.goto(path);
      const st = page.getByTestId('build-stamp');
      await st.first().waitFor({ timeout: 10000 }).catch(() => {});
      await page.waitForFunction(() => /\d{4}-\d{2}-\d{2}T/.test(document.querySelector('[data-testid="build-stamp"]')?.innerText || ''), null, { timeout: 5000 }).catch(() => {});
      const count = await st.count();
      const t1 = count ? (await st.first().innerText()).trim() : '';
      const now = Date.now();
      const m = /(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)$/.exec(t1);
      rec.check(`${label}: build-stamp count`, 1, count);
      rec.check(`${label}: text ~ regex`, 'tag · mock · 7 hex · UTC', t1, STAMP_RE.test(t1));
      rec.check(`${label}: commit = HEAD`, head, (t1.split(' · ')[2] || null));
      rec.check(`${label}: |server UTC − local clock| ≤ 5 s`, '≤ 5 s', m ? `${Math.abs(Date.parse(m[1]) - now) / 1000} s` : 'no time', !!m && Math.abs(Date.parse(m[1]) - now) <= 5000 + 999);
      await rec.shot(page, `${label} · build-stamp`, 1.4);
      await sleep(2000);
      const t2 = count ? (await st.first().innerText()).trim() : '';
      rec.check(`${label}: time changes after 2 s`, 'changed', t2 === t1 ? 'unchanged' : 'changed', t2 !== t1);
    }
  });

  tc('TC-RES-1', '310 rows on one page · newest first · no paging', 'E2E', async ({ page, rec }) => {
    await reset();
    const rv = await api('reviewer1'); let ok = true;
    for (let b = 0; b < 11; b++) {
      const cnt = b < 10 ? 30 : 10;
      const files = range(cnt, j => n(`r${pad(b * 30 + j, 3)}`));
      const r = await sendUI(page, files);
      const w = await waitFinal(rv, ((r.json && r.json.items) || []).map(i => i.id));
      ok = ok && r.status === 201 && w.ok;
      if (b === 0 || b === 10) await rec.shot(page, `staff1 batch ${b + 1}/11 (${cnt}) → ${r.status}`, 1.2);
    }
    await rv.dispose();
    rec.check('11 batches 201 + WAIT', true, ok);
    await as(page, 'reviewer1'); await openResults(page, 310);
    const rows = await rowsOf(page);
    rec.check('result-row count', 310, rows.length);
    const paging = await page.locator('a, button').filter({ hasText: /ถัดไป|next/i }).count();
    rec.check('buttons/links with ถัดไป or next', 0, paging);
    const want = range(310, k => n(`r${pad(311 - k, 3)}`));
    const got = rows.map(r => r.item);
    rec.check('DOM order = r310 … r001', true, JSON.stringify(got) === JSON.stringify(want));
    await page.evaluate(() => window.scrollTo(0, 0)); await rec.shot(page, 'reviewer1 /results top (r310)', 1.8);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await rec.shot(page, 'reviewer1 /results bottom (r001)', 1.8);
  });

  tc('TC-RES-2', 'QUEUED row attributes empty · then STD + RID-IN-LOG', 'E2E', async ({ page, rec }) => {
    await reset(); await pause(true);
    const f = n('attr');
    try {
      const r = await sendUI(page, [f]); acc(rec, r, 1);
      await as(page, 'reviewer1'); await openResults(page, 1);
      const q = firstRow(await rowsOf(page), f) || {};
      rec.check('before RESUME (status, original, seq, attempts, upstream, request-id)', ['QUEUED', '', '', '0', '', ''], [q.status, q.original, q.seq, q.attempts, q.upstream, q.rid]);
      await mark(page, [f]); await rec.shot(page, 'PAUSE · ROW QUEUED', 2);
    } finally { await pause(false); }
    const rv = await api('reviewer1'); const w = await waitFinal(rv, (await items(rv)).map(i => i.id)); await rv.dispose();
    rec.check('WAIT', true, w.ok);
    await openResults(page, 1); const rows = await rowsOf(page);
    std(rec, rows, f, 'OK');
    const rid = (firstRow(rows, f) || {}).rid;
    rec.check(`RID-IN-LOG(${rid})`, 1, ridInLog(rid));
    await mark(page, [f]); await rec.shot(page, 'after RESUME · ROW OK', 2);
  });

  tc('TC-RES-3', 'new row appears on an open /results without reload', 'E2E', async ({ page, rec }) => {
    await reset();
    await as(page, 'staff1'); await openResults(page);
    let navs = 0; page.on('framenavigated', fr => { if (fr === page.mainFrame()) navs++; });
    await rec.shot(page, 'staff1 /results open (empty)', 1.5);
    const fd = new FormData(); fd.append('urgent', 'false'); const p = payload(n('live')); fd.append('files', new File([p.buffer], p.name, { type: p.mimeType }));
    const t0 = Date.now();
    const r = await page.request.post('/api/batches', { multipart: fd });
    rec.check('POST /api/batches (page.request, same cookie)', 201, r.status());
    const sel = `[data-testid="result-row"][data-item="${n('live')}"]`;
    const appeared = await page.waitForSelector(sel, { timeout: 3000 }).then(() => Date.now() - t0).catch(() => null);
    rec.check('ROW appears ≤ 3 s', '≤ 3000 ms', appeared === null ? 'not within 3 s' : `${appeared} ms`, appeared !== null);
    await rec.shot(page, 'row appeared (no reload)', 1.5);
    const ok = await page.waitForSelector(`${sel}[data-status="OK"]`, { timeout: 60000 }).then(() => true).catch(() => false);
    rec.check('ROW data-status OK ≤ 60 s', true, ok);
    rec.check('main-frame navigations after opening (reload/goto)', 0, navs);
    await mark(page, [n('live')], false); await rec.shot(page, 'row OK (no reload)', 2);
  });

  tc('TC-TAPI-1', 'POST /api/test/reset key check · reset keeps users', 'API', async ({ browser, rec }) => {
    await reset();
    const st0 = await api('staff1'); await submitApi(st0, [n('tapi1')]); await st0.dispose();
    rec.note('one item (…_tapi1.jpg) is sent after the RU reset so that step (d) shows the reset really cleared items');
    const c = await pwRequest.newContext({ baseURL: BASE });
    const a = await c.post('/api/test/reset'), b = await c.post('/api/test/reset', { headers: { 'X-Test-Key': 'wrong' } });
    const ja = await a.json().catch(() => null), jb = await b.json().catch(() => null);
    rec.check('(a) no header → 403 BAD_TEST_KEY', [403, 'BAD_TEST_KEY'], [a.status(), ja && ja.error]);
    rec.check('(b) wrong key → 403 BAD_TEST_KEY', [403, 'BAD_TEST_KEY'], [b.status(), jb && jb.error]);
    const rv = await api('reviewer1'); const before = (await items(rv)).length;
    const cc = await c.post('/api/test/reset', { headers: { 'X-Test-Key': 'hw-test-key' } }); const jc = await cc.json().catch(() => null);
    rec.check('(c) hw-test-key → 200 {"ok":true}', [200, { ok: true }], [cc.status(), jc]);
    const after = (await items(rv)).length; await rv.dispose();
    rec.check('(d) reviewer1 items after reset', 0, after);
    const lg = await c.post('/api/login', { data: { username: 'staff1', password: PASS } });
    rec.check('(e) staff1 login after reset', 200, lg.status());
    await c.dispose();
    await rec.card(browser, { heading: 'POST /api/test/reset', body: `(a) no header → ${a.status()} ${JSON.stringify(ja)}\n(b) X-Test-Key: wrong → ${b.status()} ${JSON.stringify(jb)}\n(c) X-Test-Key: hw-test-key → ${cc.status()} ${JSON.stringify(jc)}\n(d) items before ${before} → after ${after}\n(e) POST /api/login staff1 → ${lg.status()}` });
  });

  tc('TC-TAPI-2', 'PAUSE holds the queue · RESUME processes it', 'API + E2E', async ({ page, rec }) => {
    await reset();
    const p = await pause(true); rec.check('PAUSE → 200 {"paused":true}', { status: 200, json: { paused: true } }, p);
    const f = n('tp');
    try {
      const r = await sendUI(page, [f]); acc(rec, r, 1);
      await sleep(5000);
      await as(page, 'reviewer1'); await openResults(page, 1);
      const q = firstRow(await rowsOf(page), f) || {};
      rec.check('5 s later: status QUEUED · seq empty', ['QUEUED', ''], [q.status, q.seq]);
      await mark(page, [f]); await rec.shot(page, 'PAUSE + 5 s · ROW QUEUED', 1.8);
      await as(page, 'admin1'); await page.goto('/telemetry'); await sleep(1200);
      rec.check('admin1 telemetry-pending', '1', (await page.getByTestId('telemetry-pending').innerText()).trim());
      await rec.shot(page, 'admin1 /telemetry', 1.8);
    } finally { await pause(false); }
    await as(page, 'reviewer1'); await openResults(page, 1);
    const ok = await page.waitForSelector(`[data-testid="result-row"][data-item="${f}"][data-status="OK"]`, { timeout: 10000 }).then(() => true).catch(() => false);
    rec.check('after RESUME: OK ≤ 10 s', true, ok);
    await mark(page, [f]); await rec.shot(page, 'RESUME · ROW OK', 1.8);
  });

  tc('TC-SEC-2', 'login cookie flags HttpOnly · SameSite=Lax', 'API', async ({ browser, rec }) => {
    await reset();
    const c = await pwRequest.newContext({ baseURL: BASE });
    const r = await c.post('/api/login', { data: { username: 'staff1', password: PASS } });
    const sc = r.headersArray().filter(h => h.name.toLowerCase() === 'set-cookie').map(h => h.value).join('\n');
    const j = await r.json().catch(() => null);
    rec.check('HTTP', 200, r.status());
    rec.check('Set-Cookie has rc_session= · HttpOnly · SameSite=Lax', true, /rc_session=/.test(sc) && /httponly/i.test(sc) && /samesite=lax/i.test(sc));
    rec.check('user.role · user.unit', ['staff', 'U1'], [j && j.user && j.user.role, j && j.user && j.user.unit]);
    await c.dispose();
    await rec.card(browser, { heading: 'POST /api/login staff1', body: `HTTP ${r.status()}\nSet-Cookie: ${sc.replace(/rc_session=[^;]+/, 'rc_session=<value hidden>')}\n${JSON.stringify(j)}` });
  });

  tc('TC-SEC-3', 'tampered cookie (role → reviewer) is rejected', 'API', async ({ browser, rec }) => {
    await reset();
    const c = await api('staff1'); const { cookies } = await c.storageState(); await c.dispose();
    const v = cookies.find(x => x.name === 'rc_session').value; const [data, sig] = v.split('.');
    const obj = JSON.parse(Buffer.from(data, 'base64url')); obj.role = 'reviewer';
    const forged = `${Buffer.from(JSON.stringify(obj)).toString('base64url')}.${sig}`;
    const t = await pwRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { cookie: `rc_session=${forged}` } });
    const me = await t.get('/api/me'); const rp = await t.get('/report', { maxRedirects: 0 });
    rec.check('GET /api/me', 401, me.status());
    rec.check('GET /report → 302 /login', [302, true], [rp.status(), (rp.headers()['location'] || '').endsWith('/login')]);
    await t.dispose();
    await rec.card(browser, { heading: 'forged rc_session (payload role=reviewer, old signature)', body: `payload ${JSON.stringify({ ...obj, uid: '…', iat: '…' })}\nGET /api/me → ${me.status()}\nGET /report → ${rp.status()} Location: ${rp.headers()['location']}` });
  });

  const nodeFetch = hdr => `docker compose exec -T web node -e "fetch('http://nginx:8080/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json'${hdr}},body:'{}'}).then(r=>console.log(r.status))"`;
  tc('TC-AUTH-1', 'NGINX without Authorization → 401', 'SYS', async ({ browser, rec }) => {
    const cmd = nodeFetch(''); const r = sh(cmd);
    rec.check('stdout', '401', r.stdout.trim()); rec.log(`$ ${cmd}\n${r.out}`);
    await rec.card(browser, { heading: `SYS (cwd ${process.env.RR_APP || 'hw/app'} · project ${process.env.COMPOSE_PROJECT_NAME || '-'})`, body: `$ ${cmd}\nexit ${r.code}\n${r.out}` });
  });
  tc('TC-AUTH-2', 'NGINX wrong key → 401 · mock key → not 401', 'SYS', async ({ browser, rec }) => {
    const c1 = nodeFetch(",'authorization':'Bearer wrong-key'"), c2 = nodeFetch(",'authorization':'Bearer mock-only-not-a-secret'");
    const a = sh(c1), b = sh(c2);
    rec.check('wrong-key stdout', '401', a.stdout.trim());
    rec.check('.env.example key stdout ≠ 401', 'not 401', b.stdout.trim(), b.code === 0 && b.stdout.trim() !== '' && b.stdout.trim() !== '401');
    await rec.card(browser, { heading: 'SYS docker compose exec web → nginx:8080', body: `$ ${c1}\n${a.out}\n$ ${c2}\n${b.out}` });
  });

  tc('TC-LB-1', '30 items → both upstreams used (V15)', 'E2E + SYS', async ({ page, rec }) => {
    await reset();
    const files = range(30, k => n(`lb${pad(k)}`));
    const r = await sendUI(page, files); acc(rec, r, 30);
    const rv = await api('reviewer1'); const w = await waitFinal(rv, r.json.items.map(i => i.id)); await rv.dispose();
    rec.check('WAIT', true, w.ok);
    await as(page, 'admin1'); await page.goto('/telemetry'); await sleep(1500);
    const ups = await page.$$eval('[data-testid="upstream-row"]', els => els.map(e => ({ u: e.dataset.upstream, c: e.dataset.count, s: e.dataset.state })));
    const c1 = ups.find(x => x.u === '127.0.0.1:8001'), c2 = ups.find(x => x.u === '127.0.0.1:8002');
    rec.check('data-count 8001 · 8002 integers > 0', true, !!(c1 && c2 && /^\d+$/.test(c1.c) && /^\d+$/.test(c2.c) && +c1.c > 0 && +c2.c > 0));
    rec.check('sum data-count ≥ 30', '≥ 30', c1 && c2 ? +c1.c + +c2.c : null, !!(c1 && c2 && +c1.c + +c2.c >= 30));
    await rec.shot(page, 'admin1 /telemetry', 2.5);
    const lines = logLines(); const field3 = new Set(lines.map(l => l.split('|')[2]));
    rec.check('nginx_access.log field 3 has 8001 and 8002', [true, true], [field3.has('127.0.0.1:8001'), field3.has('127.0.0.1:8002')]);
    await as(page, 'reviewer1'); await openResults(page, 30);
    const rows = await rowsOf(page);
    const bad = rows.filter(x => files.includes(x.item)).filter(x => ridInLog(x.rid, lines) !== 1);
    rec.check('RID-IN-LOG of all 30 rows (exactly 1 line each)', 0, bad.length);
    rec.log(lines.slice(-40).join('\n'));
  });

  tc('TC-NGX-1', 'every access-log line matches NGX-RE · ≥ 30 lines', 'SYS', async ({ browser, rec }) => {
    const cmd = 'bash hw/test/e2e/checks.sh ngx; echo "exit=$?"';
    const r = sh(cmd, { cwd: REPO });
    const out = r.stdout.trim().split('\n');
    rec.check('grep -cvE NGX-RE prints', '0', out[0]);
    rec.check('script exit (wc -l ≥ 30)', 'exit=0', out[out.length - 1]);
    const lines = logLines(); rec.note(`log lines: ${lines.length}`);
    await rec.card(browser, { heading: `SYS NGX-RE (cwd ${REPO})`, body: `$ ${cmd}\n${r.out}\n--- last 12 lines of hw/app/logs/nginx_access.log ---\n${lines.slice(-12).join('\n')}` });
  });

  tc('TC-TEL-1', '/telemetry: pending counts normal only · no receipt data', 'E2E', async ({ page, rec }) => {
    await reset(); await pause(true);
    try {
      const a = await sendUI(page, range(5, k => n(`t1n${k}`))), b = await sendUI(page, range(3, k => n(`t1u${k}`)), true);
      acc(rec, a, 5, ' [normal]'); acc(rec, b, 3, ' [urgent]');
      await as(page, 'admin1'); await page.goto('/telemetry'); await sleep(1500);
      const t = (await page.getByTestId('telemetry-pending').innerText()).trim();
      rec.check('telemetry-pending ~ ^[0-9]+$ and = 5', '5', t, /^[0-9]+$/.test(t) && t === '5');
      const ups = await page.$$eval('[data-testid="upstream-row"]', els => els.map(e => [e.dataset.upstream, e.dataset.state]));
      rec.check('upstream-row data-upstream', ['127.0.0.1:8001', '127.0.0.1:8002'], ups.map(x => x[0]).sort());
      rec.check('data-state ∈ {up, down}', true, ups.length === 2 && ups.every(x => ['up', 'down'].includes(x[1])));
      const body = await page.locator('body').innerText();
      rec.check('page text contains i2_s21000_t21000', false, body.includes('i2_s21000_t21000'));
      rec.check('result-row count', 0, await page.getByTestId('result-row').count());
      await rec.shot(page, 'admin1 /telemetry (PAUSE · 5 normal + 3 urgent queued)', 3);
    } finally { await pause(false); }
  });
});

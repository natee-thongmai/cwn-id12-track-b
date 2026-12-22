// RU-G12 · TEST-PLAN §4.9 · setup: reset → staff1 sends …_u1only.jpg · staff2 sends …_u2only.jpg → WAIT · TCs read only
// "403 page" = HTTP 403 + [data-testid="forbidden-message"] · "302 → /login" = maxRedirects 0 · 302 · Location ends with /login
import { test, tc, as } from '../lib/tc.mjs';
import { api, reset, submitApi, waitFinal, openResults, rowsOf, mark, once, items, BASE, PASS, sleep } from '../lib/rr.mjs';
import { request as pwRequest } from '@playwright/test';

const U1 = 'i2_s21000_t21000_u1only.jpg', U2 = 'i2_s21000_t21000_u2only.jpg';

test.describe('RU-G12', () => {
  let s;
  test.beforeAll(async () => {
    s = await once('RU-G12', async () => {
      await reset();
      const a = await api('staff1'), b = await api('staff2'), rv = await api('reviewer1');
      const r1 = await submitApi(a, [U1]), r2 = await submitApi(b, [U2]);
      const w = await waitFinal(rv, [...r1.json.items, ...r2.json.items].map(i => i.id));
      const id1 = r1.json.items[0].id;
      await a.dispose(); await b.dispose(); await rv.dispose();
      return { r1: r1.status, r2: r2.status, ok: w.ok, id1 };
    });
  });
  const head = rec => { rec.check('setup: staff1 u1only 201 · staff2 u2only 201 · WAIT', [201, 201, true], [s.r1, s.r2, s.ok]); };
  async function page403(page, rec, user, path) {
    await as(page, user);
    const resp = await page.goto(path);
    const st = resp ? resp.status() : null;
    const fm = await page.getByTestId('forbidden-message').count();
    rec.check(`${user} ${path} → 403 page`, '403 + forbidden-message', `${st}${fm ? ' + forbidden-message' : ''}`, st === 403 && fm === 1);
    await rec.shot(page, `${user} opens ${path} → ${st}`, 1.8);
  }
  const apiCall = async (user, method, path, opts = {}) => {
    const c = user ? await api(user) : await pwRequest.newContext({ baseURL: BASE });
    const r = await c.fetch(path, { method, maxRedirects: 0, ...opts });
    const out = { status: r.status(), json: await r.json().catch(() => null), location: r.headers()['location'] || null };
    await c.dispose(); return out;
  };
  const png = () => ({ files: { name: 'i2_s21000_t21000_g12.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('89504e470d0a1a0a', 'hex') } });

  tc('TC-G12-1', 'staff2 sees only U2 (UI + API)', 'E2E + API', async ({ page, rec }) => {
    head(rec);
    await as(page, 'staff2'); await openResults(page, 1);
    const rows = await rowsOf(page);
    rec.check('ROW u2only exists', true, rows.some(r => r.item === U2));
    rec.check('rows with data-unit=U1', 0, rows.filter(r => r.unit === 'U1').length);
    await mark(page, [U2]); await rec.shot(page, 'staff2 /results', 2.5);
    const c = await api('staff2'); const list = await items(c); await c.dispose();
    rec.check('GET /api/items: unit U1 entries', 0, list.filter(i => i.unit === 'U1').length);
    rec.check('GET /api/items: item u1only present', false, list.some(i => i.item === U1));
  });
  tc('TC-G12-2', 'staff1 sees only U1', 'E2E', async ({ page, rec }) => {
    head(rec);
    await as(page, 'staff1'); await openResults(page, 1);
    const rows = await rowsOf(page);
    rec.check('every row data-unit=U1', true, rows.length > 0 && rows.every(r => r.unit === 'U1'));
    rec.check('has u1only · no u2only', [true, false], [rows.some(r => r.item === U1), rows.some(r => r.item === U2)]);
    await mark(page, [U1]); await rec.shot(page, 'staff1 /results', 2.5);
  });
  tc('TC-G12-3', 'reviewer1 sees both units', 'E2E', async ({ page, rec }) => {
    head(rec);
    await as(page, 'reviewer1'); await openResults(page, 2);
    const rows = await rowsOf(page);
    rec.check('u1only data-unit', 'U1', (rows.find(r => r.item === U1) || {}).unit || null);
    rec.check('u2only data-unit', 'U2', (rows.find(r => r.item === U2) || {}).unit || null);
    await mark(page, [U1, U2]); await rec.shot(page, 'reviewer1 /results', 2.5);
  });
  tc('TC-G12-4', 'admin1 cannot submit (page 403 · API 403)', 'E2E + API', async ({ page, browser, rec }) => {
    head(rec);
    await page403(page, rec, 'admin1', '/submit');
    const rv = await api('reviewer1'); const before = (await items(rv)).length;
    const r = await apiCall('admin1', 'POST', '/api/batches', { multipart: png() });
    rec.check('POST /api/batches (admin1) HTTP', 403, r.status);
    await sleep(1000);
    rec.check('item count (reviewer1) unchanged', before, (await items(rv)).length); await rv.dispose();
    await rec.card(browser, { heading: 'admin1 POST /api/batches', body: `→ HTTP ${r.status} ${JSON.stringify(r.json)}` });
  });
  tc('TC-G12-5', 'admin1: override · /results · /report · GET /api/items → 403', 'E2E + API', async ({ page, browser, rec }) => {
    head(rec);
    const o = await apiCall('admin1', 'POST', `/api/items/${s.id1}/override`, { data: { status: 'WARN', reason: 'abcdefghij' } });
    rec.check('POST override → 403 FORBIDDEN', [403, 'FORBIDDEN'], [o.status, o.json && o.json.error]);
    await page403(page, rec, 'admin1', '/results');
    await page403(page, rec, 'admin1', '/report');
    const g = await apiCall('admin1', 'GET', '/api/items');
    rec.check('GET /api/items → 403 FORBIDDEN', [403, 'FORBIDDEN'], [g.status, g.json && g.json.error]);
    await rec.card(browser, { heading: 'admin1 API', body: `POST /api/items/${s.id1}/override → ${o.status} ${JSON.stringify(o.json)}\nGET /api/items → ${g.status} ${JSON.stringify(g.json)}` });
  });
  tc('TC-G12-6', 'admin1 /telemetry → 200 · pending · ≥ 2 upstream rows', 'E2E', async ({ page, rec }) => {
    head(rec);
    await as(page, 'admin1'); const resp = await page.goto('/telemetry'); await page.getByTestId('upstream-row').first().waitFor();
    rec.check('HTTP', 200, resp.status());
    rec.check('telemetry-pending count', 1, await page.getByTestId('telemetry-pending').count());
    const n = await page.getByTestId('upstream-row').count(); rec.check('upstream-row ≥ 2', '≥ 2', n, n >= 2);
    await rec.shot(page, 'admin1 /telemetry', 2.5);
  });
  tc('TC-G12-7', 'staff1 /telemetry · /report → 403 pages', 'E2E', async ({ page, rec }) => {
    head(rec); await page403(page, rec, 'staff1', '/telemetry'); await page403(page, rec, 'staff1', '/report');
  });
  tc('TC-G12-8', 'reviewer1 /submit · /telemetry → 403 · POST batches 403', 'E2E', async ({ page, rec }) => {
    head(rec); await page403(page, rec, 'reviewer1', '/submit'); await page403(page, rec, 'reviewer1', '/telemetry');
    const r = await apiCall('reviewer1', 'POST', '/api/batches', { multipart: png() });
    rec.check('POST /api/batches (reviewer1) HTTP', 403, r.status);
  });
  tc('TC-G12-9', 'no cookie: pages 302 → /login · API 401', 'API', async ({ browser, rec }) => {
    head(rec); const lines = [];
    for (const p of ['/results', '/report', '/telemetry', '/submit']) {
      const r = await apiCall(null, 'GET', p);
      rec.check(`GET ${p} → 302 /login`, [302, true], [r.status, !!(r.location && r.location.endsWith('/login'))]);
      lines.push(`GET ${p} → ${r.status} Location: ${r.location}`);
    }
    for (const p of ['/api/items', '/api/report', '/api/telemetry']) {
      const r = await apiCall(null, 'GET', p);
      rec.check(`GET ${p} → 401 UNAUTHENTICATED`, [401, 'UNAUTHENTICATED'], [r.status, r.json && r.json.error]);
      lines.push(`GET ${p} → ${r.status} ${JSON.stringify(r.json)}`);
    }
    await rec.card(browser, { heading: 'requests without cookie (maxRedirects 0)', body: lines.join('\n') });
  });
  tc('TC-G12-10', '4 accounts log in · wrong password rejected (V1)', 'E2E', async ({ page, browser, rec }) => {
    head(rec);
    for (const [u, home] of [['staff1', '/submit'], ['staff2', '/submit'], ['reviewer1', '/results'], ['admin1', '/telemetry']]) {
      await page.context().clearCookies();
      await page.goto('/login');
      await page.getByTestId('login-username').fill(u); await page.getByTestId('login-password').fill(PASS);
      await page.getByTestId('login-submit').click();
      await page.waitForURL(x => x.pathname === home, { timeout: 10000 }).catch(() => {});
      rec.check(`${u} lands on`, home, new URL(page.url()).pathname);
      await rec.shot(page, `${u} logged in → ${new URL(page.url()).pathname}`, 1.2);
    }
    const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 960, height: 720 } }); const p2 = await ctx.newPage();
    await p2.goto('/login');
    await p2.getByTestId('login-username').fill('staff1'); await p2.getByTestId('login-password').fill('wrong-pass');
    await p2.getByTestId('login-submit').click();
    const vis = await p2.getByTestId('login-error').waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
    rec.check('wrong-pass: login-error visible', true, vis);
    rec.check('wrong-pass: URL still /login', '/login', new URL(p2.url()).pathname);
    const me = await p2.request.get('/api/me'); rec.check('wrong-pass: GET /api/me', 401, me.status());
    await rec.shot(p2, 'staff1 + wrong-pass (new context)', 2);
    await ctx.close();
  });
});

// explore.mjs · B14 · exploratory sessions for CHARTERS.md CH-01 … CH-06 (BUG_MODE=0) · records what was observed;
// the judgement "expected vs found" is written by hand in hw/test/EXPLORATION.md
// usage: node explore.mjs <CH-01|…|all> · env RR_APP + COMPOSE_PROJECT_NAME (stack under test) · evidence → hw/test/evidence/explore/CH-xx/
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { BASE, KEY, PASS, WORK, sh, sleep, fileBytes } from './lib/rr.mjs';

const OUT = path.join(WORK, 'hw/test/evidence/explore');
const FINAL = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
const tapi = async (p, b) => (await fetch(BASE + p, { method: 'POST', headers: { 'X-Test-Key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(b || {}) })).status;
async function login(u) { const r = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: u, password: PASS }) }); return (r.headers.get('set-cookie') || '').split(';')[0]; }
// one retry on a network error only (first run: EPIPE on a pooled keep-alive socket right after `docker compose stop` of both mocks · curl to the same API answered 201)
async function call(cookie, method, p, body, extra = {}) {
  try { return await call1(cookie, method, p, body, extra); } catch (e) { notes.push(`retry ${method} ${p} after ${e.cause ? e.cause.code : e.message}`); await sleep(500); return call1(cookie, method, p, body, extra); }
}
async function call1(cookie, method, p, body, extra = {}) {
  const r = await fetch(BASE + p, { method, headers: { ...(cookie ? { cookie } : {}), ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...extra }, body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined, redirect: 'manual' });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
  return { status: r.status, json: j, text: j ? undefined : t.slice(0, 300), location: r.headers.get('location'), retry: r.headers.get('retry-after') };
}
function form(files, urgent = 'false') { const fd = new FormData(); fd.append('urgent', urgent); for (const f of files) { const n = typeof f === 'string' ? f : f.name; fd.append('files', new Blob([fileBytes(typeof f === 'string' ? undefined : f.size)]), n); } return fd; }
const send = (c, files, urgent) => call(c, 'POST', '/api/batches', form(files, urgent));
async function items(c) { return (await call(c, 'GET', '/api/items')).json.items; }
async function wait(c, ids, ms = 90000) { const t0 = Date.now(); let it = []; while (Date.now() - t0 < ms) { it = (await items(c)).filter(i => ids.includes(i.id)); if (it.length === ids.length && it.every(i => FINAL.includes(i.status))) break; await sleep(400); } return { ms: Date.now() - t0, items: it }; }
const ids = r => ((r.json && r.json.items) || []).map(i => i.id);
const brief = i => ({ item: i.item, status: i.status, attempts: i.attempts, urgent: i.urgent, answer: i.answer, error: i.error, upstream: i.upstream });

let browser;
async function shot(ch, name, user, url, fn) {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 960, height: 720 }, timezoneId: 'Asia/Bangkok' });
  if (user) { const c = await login(user); await ctx.addCookies([{ name: 'rc_session', value: c.split('=').slice(1).join('='), url: BASE }]); }
  const page = await ctx.newPage(); let st = null;
  page.on('dialog', d => { notes.push(`${ch}: dialog opened: ${d.message()}`); d.dismiss(); });
  const resp = await page.goto(url); st = resp && resp.status();
  await sleep(1500); if (fn) await fn(page);
  fs.mkdirSync(path.join(OUT, ch), { recursive: true }); await page.screenshot({ path: path.join(OUT, ch, `${name}.png`) });
  await ctx.close(); return st;
}
const notes = [];
function save(ch, data) {
  fs.mkdirSync(path.join(OUT, ch), { recursive: true });
  const p = path.join(OUT, ch, 'observations.json');
  fs.writeFileSync(p + '.tmp', JSON.stringify({ charter: ch, at: new Date().toISOString(), build: data.build, data, notes: notes.splice(0) }, null, 1)); fs.renameSync(p + '.tmp', p);
  console.log(`${ch} saved`);
}
const build = async () => (await fetch(BASE + '/api/build')).json();
const n = s => `i2_s21000_t21000_${s}.jpg`;

const CH = {
  async 'CH-01'() {
    await tapi('/api/test/reset'); const st = await login('staff1'), rv = await login('reviewer1'); const o = { build: await build(), t0: new Date().toISOString() };
    const names = { thai: 'ใบเสร็จ i2_s21000_t21000 ก.jpg', long200: 'i2_s21000_t21000_' + 'x'.repeat(179) + '.jpg', dup: n('dup'), mixed1: 'i2_s21000_t21000_m.Jpg', mixed2: 'i2_s21000_t21000_m.jPeG', bare: '.jpg', pdfjpg: 'x.pdf.jpg', xss: '<img src=x onerror=alert(1)>i2_s21000_t21000.jpg' };
    o.accept = await send(st, [names.thai, names.long200, names.dup, names.dup, names.mixed1, names.mixed2, names.bare, names.pdfjpg, names.xss]);
    o.accept_wait = await wait(rv, ids(o.accept)); o.accept_wait.items = o.accept_wait.items.map(brief);
    o.long200_len = [...names.long200].length;
    o.jpgpdf = await send(st, ['x.jpg.pdf']);
    for (const u of ['yes', '1', 'on', 'true', 'TRUE']) { const r = await send(st, [n(`urg_${u}`)], u); o[`urgent_${u}`] = { status: r.status, urgent: (await items(rv)).find(i => i.item === n(`urg_${u}`))?.urgent ?? null }; }
    o.urgent6_pdf = await send(st, [...Array.from({ length: 5 }, (_, k) => n(`u6p_${k}`)), { name: 'x_u6.pdf', size: 100 }], 'true');
    const before = (await items(rv)).length;
    const t30 = Date.now(); const big = await send(st, Array.from({ length: 30 }, (_, k) => ({ name: n(`big_${k}`), size: 5 * 1024 * 1024 })));
    o.big30 = { status: big.status, accepted: big.json && big.json.accepted, post_ms: Date.now() - t30 };
    const w = await wait(rv, ids(big)); o.big30.final_ms_after_201 = w.ms; o.big30.statuses = [...new Set(w.items.map(i => i.status))];
    o.items_delta = (await items(rv)).length - before;
    o.ui_double = {};
    o.ui_double.page_status = await shot('CH-01', 'double-click', 'staff1', '/submit', async page => {
      const c0 = (await items(rv)).length;
      await page.getByTestId('submit-files').setInputFiles([1, 2, 3].map(k => ({ name: n(`dbl_${k}`), mimeType: 'image/jpeg', buffer: fileBytes() })));
      await page.getByTestId('submit-send').dblclick(); await sleep(2500);
      o.ui_double.rows_added = (await items(rv)).length - c0;
    });
    await shot('CH-01', 'results-thai-xss', 'reviewer1', '/results', async page => { await page.evaluate(() => window.scrollTo(0, 0)); });
    save('CH-01', o);
  },
  async 'CH-02'() {
    await tapi('/api/test/reset'); const s1 = await login('staff1'), s2 = await login('staff2'), rv = await login('reviewer1'), ad = await login('admin1');
    const o = { build: await build() };
    const r = await send(s1, [n('ch02_u1')]); const id = ids(r)[0]; await wait(rv, [id]);
    o.staff2_get_u1 = await call(s2, 'GET', `/api/items/${id}`);
    o.staff2_override_u1 = await call(s2, 'POST', `/api/items/${id}/override`, { status: 'WARN', reason: 'abcdefghij' });
    o.staff1_report_csv = await call(s1, 'GET', '/api/report.csv');
    o.admin_get_item = await call(ad, 'GET', `/api/items/${id}`);
    const [d, sig] = s1.split('=')[1].split('.'); const pl = JSON.parse(Buffer.from(d, 'base64url')); pl.role = 'reviewer';
    o.forged_me = await call(`rc_session=${Buffer.from(JSON.stringify(pl)).toString('base64url')}.${sig}`, 'GET', '/api/me');
    o.no_sig_me = await call(`rc_session=${d}`, 'GET', '/api/me');
    const lo = await call(s1, 'POST', '/api/logout'); o.logout = lo.status;
    o.reuse_after_logout_me = await call(s1, 'GET', '/api/me');
    o.login_page_logged_in = await call(rv, 'GET', '/login');
    o.root_redirect = { staff1: (await call(s2, 'GET', '/')).location, anon: (await call(null, 'GET', '/')).location };
    o.reset_from_reviewer_no_key = await call(rv, 'POST', '/api/test/reset');
    o.admin_report_csv = await call(ad, 'GET', '/api/report.csv');
    o.staff_telemetry_api = await call(s1, 'GET', '/api/telemetry');
    const all = Object.values(o).filter(v => v && typeof v === 'object' && 'status' in v).map(v => v.status);
    o.any_5xx = all.some(s => s >= 500);
    o.p403_status = await shot('CH-02', '403-staff1-telemetry', 'staff1', '/telemetry');
    save('CH-02', o);
  },
  async 'CH-03'() {
    await tapi('/api/test/reset'); const st = await login('staff1'), rv = await login('reviewer1'), ad = await login('admin1'); const o = { build: await build() };
    const b = await send(st, Array.from({ length: 30 }, (_, k) => n(`flip${k}`)));
    for (let k = 0; k < 10; k++) { await tapi('/api/test/dispatcher', { paused: k % 2 === 0 }); await sleep(150); }
    await tapi('/api/test/dispatcher', { paused: false });
    const w = await wait(rv, ids(b)); const seq = w.items.map(i => i.seq).sort((a, c) => a - c);
    o.flip = { final: w.items.every(i => FINAL.includes(i.status)), seq_contiguous: seq.every((s, k) => s === k + 1), max_attempts: Math.max(...w.items.map(i => i.attempts)), statuses: [...new Set(w.items.map(i => i.status))] };
    // reset while PROCESSING then a new batch at once
    const slow = await send(st, Array.from({ length: 12 }, (_, k) => n(`rp${k}`))); await sleep(150);
    await tapi('/api/test/reset'); const fresh = await send(st, [n('after_reset')]); const wf = await wait(rv, ids(fresh)); await sleep(2000);
    const all = await items(rv); o.reset_mid = { items_after: all.map(brief), seq: all.map(i => i.seq) };
    // both mocks stopped
    sh('docker compose stop mock-ai-0 mock-ai-1'); const t0 = Date.now();
    const dead = await send(st, [n('dead1'), n('dead2'), n('dead3')]); const wd = await wait(rv, ids(dead), 120000);
    o.both_stopped = { ms: Date.now() - t0, items: wd.items.map(brief) };
    sh('docker compose start mock-ai-0 mock-ai-1'); await sleep(3000);
    // stop mock-ai-0 in the middle of a 30-item batch
    const mid = await send(st, Array.from({ length: 30 }, (_, k) => n(`mid${k}`))); await sleep(600); sh('docker compose stop mock-ai-0');
    const wm = await wait(rv, ids(mid)); o.stop_mid = { ms: wm.ms, statuses: wm.items.reduce((a, i) => ({ ...a, [i.status]: (a[i.status] || 0) + 1 }), {}), max_attempts: Math.max(...wm.items.map(i => i.attempts)) };
    o.telemetry_during = (await call(ad, 'GET', '/api/telemetry')).json;
    sh('docker compose start mock-ai-0'); await sleep(2000);
    const u = await send(st, ['i2_s21000_t21000_fail2_u.jpg', 'poison_u_i2_s21000_t21000.jpg', n('u_ok'), 'poison_fail2_i2_s21000_t21000.jpg', 'POISON_x.jpg'], 'true');
    const wu = await wait(rv, ids(u)); o.urgent_mix = wu.items.map(brief);
    // restart web while poison is being retried
    const p = await send(st, ['poison_rs_i2_s21000_t21000.jpg']); await sleep(400);
    const rs = sh('docker compose restart web'); o.restart_web_exit = rs.code;
    for (let k = 0; k < 120; k++) { try { if ((await fetch(BASE + '/api/health')).status === 200) break; } catch {} await sleep(1000); }
    const rv2 = await login('reviewer1'); const wp = await wait(rv2, ids(p), 120000); o.restart_poison = wp.items.map(brief);
    const a2 = await login('admin1'); o.pending_end = (await call(a2, 'GET', '/api/telemetry')).json.pending;
    save('CH-03', o);
  },
  async 'CH-04'() {
    await tapi('/api/test/reset'); const st = await login('staff1'), rv = await login('reviewer1'); const o = { build: await build() };
    const r = await send(st, [n('ov_a'), 'poison_ov_i2_s21000_t21000.jpg', n('ov_b')]); const [a, e, b] = ids(r); await wait(rv, [a, e, b]);
    const ov = (id, status, reason) => call(rv, 'POST', `/api/items/${id}/override`, { status, reason });
    o.emoji_9plus1 = await ov(a, 'WARN', 'abcdefghi😀');
    o.emoji_8plus1 = await ov(a, 'WARN', 'abcdefgh😀');
    o.newline = await ov(a, 'OK', 'abcd\nefghi');
    const rep = async () => (await call(rv, 'GET', '/api/report')).json.rows.find(x => x.unit === 'U1');
    o.report_before_error_fix = await rep();
    o.error_to_ok = await ov(e, 'OK', 'abcdefghij');
    o.report_after_error_fix = await rep();
    for (const s of ['WARN', 'ALERT', 'OK']) await ov(b, s, 'abcdefghij');
    o.same_status = await ov(b, 'OK', 'abcdefghij');
    const d = await call(rv, 'GET', `/api/items/${b}`); o.after_4_overrides = { original: d.json.item.original_status, status: d.json.item.status, n_overrides: d.json.overrides.length };
    for (const q of ['2026-13-40', 'abc', '', '2026-02-30', '2099-01-01']) o[`report_date_${q || 'empty'}`] = await call(rv, 'GET', `/api/report?date=${q}`);
    const csv = await fetch(BASE + '/api/report.csv', { headers: { cookie: rv } }); const buf = Buffer.from(await csv.arrayBuffer());
    o.csv = { content_type: csv.headers.get('content-type'), bom: buf.slice(0, 3).toString('hex') === 'efbbbf', crlf: buf.includes('\r\n'), text: buf.toString('utf8') };
    o.future_ui = await shot('CH-04', 'report-future-date', 'reviewer1', '/report', async page => { await page.getByTestId('report-date').fill('2099-01-01'); await sleep(1500); });
    save('CH-04', o);
  },
  async 'CH-05'() {
    await tapi('/api/test/reset'); const st = await login('staff1'), rv = await login('reviewer1'); const o = { build: await build() };
    const names = ['xi2_s21000_t21000.jpg', 'a_i2_s21000_t21000.jpg', 'i1_s1_t1_i2_s500000_t500000.jpg', 'i2_s21000_t210001.jpg', 'i999_s999999999999_t999999999999.jpg', 'i0_s5_t0.jpg', 'i2_s021000_t021000.jpg'];
    const r = await send(st, names); const w = await wait(rv, ids(r)); o.names = w.items.map(brief);
    const js = sh(`node --input-type=module -e "import * as R from '${process.env.RR_REPO || WORK}/hw/app/web/lib/rules.mjs'; const t=['\\\`\\\`\\\`json\\n{\\"items\\":[{\\"price\\":\\"5\\"}],\\"total\\":\\"5\\"}\\n\\\`\\\`\\\`','{\\"items\\":[],\\"total\\":\\"Rp 0\\"}','{\\"items\\":[],\\"total\\":0}','{\\"items\\":[],\\"total\\":\\"-5.000\\"}','{\\"items\\":[],\\"total\\":60.0}','{\\"items\\":{},\\"total\\":\\"5\\"}','{\\"items\\":[],\\"total\\":NaN}']; for (const x of t){const a=R.parseModelText(x,[],10); console.log(JSON.stringify({text:x,answer:a,status:R.decideStatus(a)}))}"`);
    o.js_parse = js.stdout.trim().split('\n').map(l => { try { return JSON.parse(l); } catch { return l; } }); o.js_exit = js.code;
    const py = sh(`python3 -I -c "
import sys,json; sys.path.insert(0,'${process.env.RR_REPO || WORK}/hw/app/ai/eval'); import rules as R
for x in ['\\x60\\x60\\x60json\\n{\\"items\\":[{\\"price\\":\\"5\\"}],\\"total\\":\\"5\\"}\\n\\x60\\x60\\x60','{\\"items\\":[],\\"total\\":\\"Rp 0\\"}','{\\"items\\":[],\\"total\\":0}','{\\"items\\":[],\\"total\\":\\"-5.000\\"}','{\\"items\\":[],\\"total\\":60.0}','{\\"items\\":{},\\"total\\":\\"5\\"}','{\\"items\\":[],\\"total\\":NaN}']:
    a=R.parse_model_text(x,[],10); print(json.dumps({'text':x,'answer':a,'status':R.decide_status(a)}))"`);
    o.py_parse = py.stdout.trim().split('\n').map(l => { try { return JSON.parse(l); } catch { return l; } }); o.py_exit = py.code; o.py_err = py.stderr.slice(0, 400);
    await shot('CH-05', 'results-names', 'reviewer1', '/results');
    save('CH-05', o);
  },
  async 'CH-06'() {
    await tapi('/api/test/reset'); const st = await login('staff1'), rv = await login('reviewer1'), ad = await login('admin1'); const o = { build: await build() };
    const tele = async () => (await call(ad, 'GET', '/api/telemetry')).json;
    const logPath = path.join(process.env.RR_APP || path.join(WORK, 'hw/app'), 'logs/nginx_access.log');
    const lines0 = fs.readFileSync(logPath, 'utf8').split('\n').filter(Boolean).length;
    sh('docker compose stop mock-ai-0');
    const a = await send(st, Array.from({ length: 10 }, (_, k) => n(`s0_${k}`))); const wa = await wait(rv, ids(a));
    o.stop0 = { statuses: [...new Set(wa.items.map(i => i.status))], telemetry: await tele() };
    await shot('CH-06', 'telemetry-mock0-stopped', 'admin1', '/telemetry');
    sh('docker compose start mock-ai-0'); await sleep(2000);
    const b = await send(st, Array.from({ length: 6 }, (_, k) => n(`s0b_${k}`))); await wait(rv, ids(b)); o.after_start0 = await tele();
    sh('docker compose stop mock-ai-1'); await sleep(1000); sh('docker compose start mock-ai-1');
    const c = await send(st, Array.from({ length: 6 }, (_, k) => n(`q1_${k}`))); await wait(rv, ids(c)); o.quick_stop_start1 = await tele();
    const big = await send(st, Array.from({ length: 30 }, (_, k) => n(`ngx_${k}`))); await sleep(500);
    const rn = sh('docker compose restart nginx'); o.restart_nginx_exit = rn.code;
    const wb = await wait(rv, ids(big), 120000); o.restart_nginx = { ms: wb.ms, statuses: wb.items.reduce((x, i) => ({ ...x, [i.status]: (x[i.status] || 0) + 1 }), {}), max_attempts: Math.max(...wb.items.map(i => i.attempts)), multi_upstream: wb.items.filter(i => String(i.upstream || '').includes(',')).length };
    await sleep(2000);
    const t = await tele(); const lines = fs.readFileSync(logPath, 'utf8').split('\n').filter(Boolean).slice(lines0);
    o.count_vs_log = { sum_data_count: t.upstreams.reduce((s, u) => s + u.count, 0), log_200_lines_since_reset: lines.filter(l => l.split('|')[5] === '200').length, log_lines: lines.length, upstream_rows: t.upstreams.map(u => u.upstream) };
    o.err_log_tail = sh(`tail -n 5 ${path.join(path.dirname(logPath), 'nginx_error.log')}`).stdout.split('\n').map(l => l.replace(/client: [^,]+/, 'client: <ip>'));
    for (const tz of ['America/New_York', 'Asia/Tokyo']) {
      const ctx = await browser.newContext({ baseURL: BASE, timezoneId: tz, viewport: { width: 960, height: 720 } }); const p = await ctx.newPage(); await p.goto('/login'); await sleep(1500);
      o[`stamp_${tz}`] = { stamp: await p.getByTestId('build-stamp').innerText(), local_utc: new Date().toISOString() }; await p.screenshot({ path: path.join(OUT, 'CH-06', `stamp-${tz.replace('/', '-')}.png`) }); await ctx.close();
    }
    o.p403 = await shot('CH-06', 'stamp-403', 'staff1', '/report');
    save('CH-06', o);
  },
};

browser = await chromium.launch();
const which = process.argv[2] === 'all' ? Object.keys(CH) : process.argv.slice(2);
for (const ch of which) { console.log(`${ch} start ${new Date().toISOString()}`); await CH[ch](); }
await browser.close();

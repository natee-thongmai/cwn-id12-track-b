// ReceiptRush e2e helpers (B14) · TEST-PLAN §2.1 definitions (ROW · FINAL · WAIT · STD · ACC · REJ · PAUSE · SEQ · RID-IN-LOG)
// Every TC records soft checks + screenshot frames; the verdict card and results JSON are written by finish().
// Env: RR_BASE (http://127.0.0.1:3430) · RR_REPO (repo under test, e.g. /tmp/rr-clean) · RR_APP (RR_REPO/hw/app)
//      RR_ROUND (folder under hw/test/evidence/, e.g. round-a · bughunt · round-c) · RR_RUN_ID (one value per invocation)
//      RR_DATA (output dir of gen_testdata.py) · COMPOSE_PROJECT_NAME (compose project of the stack under test)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { request as pwRequest } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const E2E = path.resolve(HERE, '..');
export const WORK = path.resolve(E2E, '../../..');                 // working repo (evidence is written here)
export const BASE = process.env.RR_BASE || 'http://127.0.0.1:3430';
export const REPO = process.env.RR_REPO || WORK;                   // repo whose stack is under test
export const APP = process.env.RR_APP || path.join(REPO, 'hw/app');
export const ROUND = process.env.RR_ROUND || 'round-dev';
export const RUN_ID = process.env.RR_RUN_ID || 'manual';
export const DATA = process.env.RR_DATA || '/tmp/rr-data';
export const EVID = path.join(WORK, 'hw/test/evidence', ROUND);
export const KEY = 'hw-test-key';
export const PASS = 'Hw-test-pass';
export const FINAL = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
export const THAI = /[฀-๿]/;
for (const d of ['results', 'frames', 'state', 'logs']) fs.mkdirSync(path.join(EVID, d), { recursive: true });

// ---------- test files (same bytes as gen_testdata.py write(): PNG 1x1 69 bytes, zero padded to size) ----------
let BASE_PNG = null;
export function basePng() {
  if (!BASE_PNG) BASE_PNG = fs.readFileSync(path.join(DATA, 'r1/i2_s499999_t499999.jpg'));
  return BASE_PNG;
}
export function fileBytes(size) {
  const b = basePng();
  if (size === undefined || size === null) return b;
  const out = Buffer.alloc(size);
  b.copy(out, 0, 0, Math.min(b.length, size));
  return out;
}
export function mimeOf(name) {
  if (/\.png$/i.test(name)) return 'image/png';
  if (/\.jpe?g$/i.test(name)) return 'image/jpeg';
  if (/\.pdf$/i.test(name)) return 'application/pdf';
  if (/\.gif$/i.test(name)) return 'image/gif';
  return 'application/octet-stream';
}
// f = "name" or {name, size}
export const spec = f => (typeof f === 'string' ? { name: f } : f);
export const payload = f => { const s = spec(f); return { name: s.name, mimeType: mimeOf(s.name), buffer: fileBytes(s.size) }; };
export const range = (n, fn) => Array.from({ length: n }, (_, k) => fn(k + 1));
export const pad = (k, w = 2) => String(k).padStart(w, '0');
export const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- API ----------
export async function api(user) {
  const ctx = await pwRequest.newContext({ baseURL: BASE });
  if (user) {
    const r = await ctx.post('/api/login', { data: { username: user, password: PASS } });
    if (r.status() !== 200) throw new Error(`login ${user} -> ${r.status()}`);
  }
  return ctx;
}
export async function testApi(pathname, data) {
  const ctx = await pwRequest.newContext({ baseURL: BASE });
  const r = await ctx.post(pathname, { headers: { 'X-Test-Key': KEY }, data });
  const out = { status: r.status(), json: await r.json().catch(() => null) };
  await ctx.dispose();
  return out;
}
export const reset = () => testApi('/api/test/reset');
export const pause = paused => testApi('/api/test/dispatcher', { paused });
export async function submitApi(ctx, files, urgent = false) {
  const fd = new FormData();
  fd.append('urgent', urgent ? 'true' : 'false');
  for (const f of files) { const p = payload(f); fd.append('files', new File([p.buffer], p.name, { type: p.mimeType })); }
  const r = await ctx.post('/api/batches', { multipart: fd });
  return { status: r.status(), json: await r.json().catch(() => null), headers: r.headers() };
}
export async function items(ctx) {
  const r = await ctx.get('/api/items');
  const j = await r.json().catch(() => null);
  return (j && j.items) || [];
}
export async function itemDetail(ctx, id) {
  const r = await ctx.get(`/api/items/${id}`);
  return { status: r.status(), json: await r.json().catch(() => null) };
}
// WAIT: poll GET /api/items every 500 ms until every id is FINAL (limit 60 s per batch from the 201)
export async function waitFinal(ctx, ids, limitMs = 60000) {
  const t0 = Date.now(), want = new Set(ids.map(Number));
  let list = [];
  while (Date.now() - t0 <= limitMs) {
    list = (await items(ctx)).filter(i => want.has(Number(i.id)));
    if (list.length === want.size && list.every(i => FINAL.includes(i.status))) return { ok: true, ms: Date.now() - t0, items: list };
    await sleep(500);
  }
  return { ok: false, ms: Date.now() - t0, items: list };
}
export async function waitPending(ctx, pred, limitMs = 60000) {
  const t0 = Date.now(); let v = null;
  while (Date.now() - t0 <= limitMs) {
    const r = await ctx.get('/api/telemetry'); const j = await r.json().catch(() => null);
    v = j ? j.pending : null;
    if (v !== null && pred(v)) return v;
    await sleep(500);
  }
  return v;
}

// ---------- UI ----------
export async function loginUI(page, user, password = PASS) {
  await page.goto('/login');
  await page.getByTestId('login-username').fill(user);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
  if (password === PASS) await page.waitForURL(u => !u.pathname.endsWith('/login'), { timeout: 15000 });
}
// BATCH via /submit · returns the intercepted POST /api/batches response
export async function submitUI(page, files, urgent = false, { goto = true } = {}) {
  if (goto) await page.goto('/submit');
  if (files.length) await page.getByTestId('submit-files').setInputFiles(files.map(payload));
  if (urgent) await page.getByTestId('submit-urgent').check();
  const [resp] = await Promise.all([
    page.waitForResponse(r => r.url().endsWith('/api/batches') && r.request().method() === 'POST', { timeout: 60000 }),
    page.getByTestId('submit-send').click(),
  ]);
  const json = await resp.json().catch(() => null);
  return { status: resp.status(), json, headers: resp.headers() };
}
export async function rowsOf(page) {
  return page.$$eval('[data-testid="result-row"]', els => els.map(e => ({
    id: e.dataset.id, item: e.dataset.item, unit: e.dataset.unit, urgent: e.dataset.urgent, status: e.dataset.status,
    original: e.dataset.originalStatus, seq: e.dataset.seq, attempts: e.dataset.attempts, upstream: e.dataset.upstream, rid: e.dataset.requestId,
  })));
}
export async function openResults(page, expectCount) {
  await page.goto('/results');
  await page.waitForSelector('[data-testid="result-row"], [data-testid="results-empty"]', { timeout: 20000 });
  if (expectCount !== undefined) await page.waitForFunction(n => document.querySelectorAll('[data-testid="result-row"]').length >= n, expectCount, { timeout: 20000 }).catch(() => {});
}
// mark rows (outline) so the GIF frame shows which rows a TC judged
export async function mark(page, names, scroll = true) {
  await page.evaluate(({ names, scroll }) => {
    document.querySelectorAll('[data-rr-mark]').forEach(e => { e.style.outline = ''; e.removeAttribute('data-rr-mark'); });
    let first = null;
    for (const n of names) {
      const e = document.querySelector(`[data-testid="result-row"][data-item="${CSS.escape(n)}"]`);
      if (e) { e.style.outline = '3px solid #e8590c'; e.setAttribute('data-rr-mark', '1'); first = first || e; }
    }
    if (first && scroll) first.scrollIntoView({ block: 'center' });
  }, { names, scroll });
}
export async function reportRow(page, unit) {
  return page.$eval(`[data-testid="report-row"][data-unit="${unit}"]`, e => ({ ...e.dataset })).catch(() => null);
}
export async function stampText(page) {
  return page.getByTestId('build-stamp').first().innerText().catch(() => null);
}

// ---------- shell (docker compose runs in RR_APP with COMPOSE_PROJECT_NAME of the stack under test) ----------
export function sh(cmd, { cwd = APP, timeout = 600000 } = {}) {
  const r = spawnSync('bash', ['-c', cmd], { cwd, env: process.env, encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr ? (r.stdout ? '\n' : '') + r.stderr : ''), stdout: r.stdout || '', stderr: r.stderr || '' };
}
export async function waitHealth(limitS = 120) {
  const t0 = Date.now();
  while ((Date.now() - t0) / 1000 <= limitS) {
    try { const r = await fetch(`${BASE}/api/health`); if (r.status === 200) return (Date.now() - t0) / 1000; } catch {}
    await sleep(1000);
  }
  return null;
}
export function logLines() {
  const p = path.join(APP, 'logs/nginx_access.log');
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n').filter(Boolean) : [];
}
// RID-IN-LOG(r): r is field 1 of exactly one access-log line
export function ridInLog(rid, lines = logLines()) { return lines.filter(l => l.split('|')[0] === rid).length; }
export function gitShort() { const r = sh('git rev-parse --short=7 HEAD', { cwd: REPO }); return r.code === 0 ? r.stdout.trim() : null; }
export const bangkokToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
export const bangkokYesterday = () => new Date(Date.now() + 7 * 3600e3 - 86400e3).toISOString().slice(0, 10);

// ---------- once-per-run setup (a failed test restarts the worker; the RU state lives in the DB, so setup must not re-run) ----------
export async function once(ru, fn) {
  const p = path.join(EVID, 'state', `${ru}.json`);
  if (fs.existsSync(p)) { const s = JSON.parse(fs.readFileSync(p, 'utf8')); if (s.run_id === RUN_ID) return s.data; }
  const data = await fn();
  fs.writeFileSync(p + '.tmp', JSON.stringify({ run_id: RUN_ID, at: new Date().toISOString(), data }, null, 1));
  fs.renameSync(p + '.tmp', p);
  return data;
}

// ---------- recorder ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const show = v => (typeof v === 'string' ? v : JSON.stringify(v));
const canon = v => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canon(v[k])])) : v);
export const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));   // deep-equal, key order ignored
export class Rec {
  constructor(tc, title = '', level = 'E2E') {
    this.tc = tc; this.title = title; this.level = level; this.checks = []; this.frames = []; this.notes = []; this.logs = [];
    this.started = new Date().toISOString(); this.mode = 'RU';
    this.dir = path.join(EVID, 'frames', tc);
    fs.rmSync(this.dir, { recursive: true, force: true }); fs.mkdirSync(this.dir, { recursive: true });
  }
  // check(name, expected, actual[, ok]) · ok defaults to deep equality
  check(name, expected, actual, ok) {
    const pass = ok === undefined ? same(expected, actual) : !!ok;
    this.checks.push({ name, expected: show(expected), actual: show(actual), ok: pass });
    return pass;
  }
  note(s) { this.notes.push(String(s)); }
  log(s) { this.logs.push(String(s)); }
  frameFile() { return path.join(this.dir, `${pad(this.frames.length + 1, 3)}.png`); }
  addFrame(file, hold = 1.5, caption = '') { this.frames.push({ file: path.relative(WORK, file), hold, caption }); }
  // screenshot of the current page with a caption bar (removed again after the shot)
  async shot(page, caption, hold = 1.5) {
    const file = this.frameFile();
    try {
      await page.evaluate(({ tc, caption }) => {
        const d = document.createElement('div'); d.id = 'rr-cap';
        d.textContent = `${tc} · ${caption} · ${new Date().toISOString().slice(11, 19)}Z`;
        d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#1f2937;color:#fff;font:600 15px sans-serif;padding:6px 10px;opacity:.92';
        document.body.appendChild(d);
      }, { tc: this.tc, caption }).catch(() => {});
      await page.screenshot({ path: file });
      await page.evaluate(() => document.getElementById('rr-cap')?.remove()).catch(() => {});
      this.addFrame(file, hold, caption);
    } catch (e) { this.note(`screenshot failed: ${e.message.split('\n')[0]}`); }
  }
  // reuse a frame recorded by the RU setup
  reuse(frames) { for (const f of frames || []) this.frames.push(f); }
  failed() { return this.checks.filter(c => !c.ok).map(c => `${c.name}: expected ${c.expected} got ${c.actual}`); }
  verdict() { return this.checks.length > 0 && this.failed().length === 0 ? 'PASS' : 'FAIL'; }
  // terminal-style card (UNIT/SCR/SYS/API evidence) or the final verdict card
  async card(browser, { heading, body = '', hold = 2.5 }) {
    const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
    await page.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0f172a;color:#e2e8f0;font:14px/1.45 'DejaVu Sans Mono',monospace">
      <div style="background:#1f2937;color:#fff;font:600 16px sans-serif;padding:8px 12px">${esc(this.tc)} · ${esc(heading)} · ${new Date().toISOString().slice(0, 19)}Z</div>
      <pre style="margin:0;padding:10px 12px;white-space:pre-wrap;word-break:break-all">${esc(body).slice(0, 9000)}</pre></body>`);
    const file = this.frameFile(); await page.screenshot({ path: file }); await page.close();
    this.addFrame(file, hold, heading);
  }
  async finish(browser) {
    const v = this.verdict();
    const rows = this.checks.map(c => `<tr style="background:${c.ok ? '#ecfdf5' : '#fef2f2'}"><td>${c.ok ? '✓' : '✗'}</td><td>${esc(c.name)}</td><td>${esc(c.expected).slice(0, 220)}</td><td>${esc(c.actual).slice(0, 220)}</td></tr>`).join('');
    const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
    await page.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;font:13px sans-serif">
      <div style="background:${v === 'PASS' ? '#166534' : '#991b1b'};color:#fff;padding:10px 14px;font:700 22px sans-serif">${esc(this.tc)} · ${v}</div>
      <div style="padding:6px 14px;color:#334155">${esc(this.title)} · ระดับ ${esc(this.level)} · รอบ ${esc(ROUND)} · ${esc(this.mode)} · ${new Date().toISOString().slice(0, 19)}Z · commit ${esc(gitShort() || '-')}</div>
      <table style="border-collapse:collapse;margin:0 14px;width:932px;font:12px monospace" border="1" cellpadding="3"><tr style="background:#e2e8f0"><th></th><th>check</th><th>expected</th><th>actual</th></tr>${rows}</table>
      ${this.notes.length ? `<div style="padding:6px 14px;color:#7c2d12">${this.notes.map(esc).join('<br>')}</div>` : ''}</body>`);
    const file = this.frameFile(); await page.screenshot({ path: file }); await page.close();
    this.addFrame(file, 3, 'verdict');
    const out = {
      tc: this.tc, title: this.title, level: this.level, round: ROUND, run_id: RUN_ID, mode: this.mode, verdict: v,
      started: this.started, ended: new Date().toISOString(), commit: gitShort(), checks: this.checks, notes: this.notes, frames: this.frames,
    };
    const p = path.join(EVID, 'results', `${this.tc}.json`);
    fs.writeFileSync(p + '.tmp', JSON.stringify(out, null, 1)); fs.renameSync(p + '.tmp', p);
    if (this.logs.length) fs.writeFileSync(path.join(EVID, 'logs', `${this.tc}.log`), this.logs.join('\n') + '\n');
    return v;
  }
}
export const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');

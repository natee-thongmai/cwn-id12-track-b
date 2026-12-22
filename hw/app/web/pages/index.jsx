// ReceiptRush UI (B06) · one Next.js page that renders every view.
// server.mjs guards /submit /results /report /telemetry before Next.js sees them
// (302 /login when logged out, 403 for the wrong role); next.config.mjs rewrites
// those paths and /login to this page. data-testid / data-* follow CONTRACT.md §5.
import Head from 'next/head';
import BuildStamp from '../components/BuildStamp';
import { useCallback, useEffect, useRef, useState } from 'react';

const VIEWS = ['login', 'submit', 'results', 'report', 'telemetry'];
// Same table as the server.mjs page guard (CONTRACT §3.1); checked again here so no
// route into this page (e.g. /?view=… or the _next/data JSON route) skips it.
const VIEW_ROLES = { submit: ['staff'], results: ['staff', 'reviewer'], report: ['reviewer'], telemetry: ['admin'] };
const FINAL = ['OK', 'WARN', 'ALERT', 'INVALID', 'ERROR'];
const OVERRIDE_CHOICES = ['OK', 'WARN', 'ALERT', 'INVALID'];
const ROLE_TH = { staff: 'ผู้ส่งงาน', reviewer: 'ผู้ตรวจทาน', admin: 'ผู้ดูแลระบบ' };
const UNIT_TH = { U1: 'แผนกขาย', U2: 'แผนกที่ปรึกษา' };
const STATUS_TH = {
  QUEUED: 'รอคิว', PROCESSING: 'กำลังอ่าน', OK: 'ปกติ', WARN: 'เตือน', ALERT: 'แจ้งเตือน',
  INVALID: 'อ่านยอดรวมไม่ได้', ERROR: 'ผิดพลาด',
};
const NAV = {
  staff: [['/submit', 'ส่งใบเสร็จ'], ['/results', 'ผลการอ่าน']],
  reviewer: [['/results', 'ผลการอ่าน'], ['/report', 'รายงานรายวัน']],
  admin: [['/telemetry', 'สถานะระบบ']],
};
const MESSAGES = {
  G1_EMPTY: 'กรุณาเลือกภาพใบเสร็จอย่างน้อย 1 ภาพ',
  G1_TOO_MANY: 'ส่งได้ไม่เกิน 30 ภาพต่อชุด',
  G2_TYPE: 'รับเฉพาะไฟล์ JPG หรือ PNG',
  G2_EMPTY: 'ไฟล์ว่าง (0 ไบต์) ส่งไม่ได้',
  G2_SIZE: 'ไฟล์ต้องมีขนาดไม่เกิน 5 MB',
  G3_URGENT_LIMIT: 'ชุดด่วนส่งได้ไม่เกิน 5 ภาพ',
  G6_CAPACITY: 'คิวงานปกติเต็ม กรุณาส่งใหม่ในอีก {retry_after} วินาที',
  G8_REASON_SHORT: 'เหตุผลต้องยาวอย่างน้อย 10 ตัวอักษร',
  BAD_CREDENTIALS: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
  BAD_STATUS: 'สถานะที่เลือกไม่ถูกต้อง',
  NOT_FINAL: 'รายการนี้ยังไม่ได้สถานะสุดท้าย',
  NOT_FOUND: 'ไม่พบรายการ',
  FORBIDDEN: 'ไม่มีสิทธิ์ทำรายการนี้',
  UNAUTHENTICATED: 'กรุณาเข้าสู่ระบบใหม่',
  BAD_DATE: 'วันที่ไม่ถูกต้อง',
  BAD_REQUEST: 'คำขอไม่ถูกต้อง',
  NETWORK: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่',
};

function messageFor(body, status, retryAfter) {
  const code = (body && body.error) || (status === 429 ? 'G6_CAPACITY' : '');
  const template = MESSAGES[code] || (body && body.message) || `เกิดข้อผิดพลาด (HTTP ${status})`;
  return template.replace('{retry_after}', String(retryAfter ?? (body && body.retry_after) ?? 60));
}

function bangkokToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// Fixed format (no locale data) so server-rendered HTML hydrates identically.
function bangkokTime(iso) {
  const ms = Date.parse(iso || '');
  return Number.isNaN(ms) ? '' : new Date(ms + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
}

const str = v => (v === null || v === undefined ? '' : String(v));
const money = v => (v === null || v === undefined ? '—' : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
// answer field → data-* value ("" when answer or the field is null · CONTRACT §5.2)
const ans = (answer, key) => (answer ? str(answer[key]) : '');

async function getJson(url, options) {
  const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...options });
  let body = null;
  try { body = await response.json(); } catch {}
  return { status: response.status, ok: response.ok, body, headers: response.headers };
}

// Calls fn every `ms` without overlapping requests; stops when the page unmounts.
function usePoll(fn, ms, enabled = true) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true, timer = null;
    const tick = async () => {
      try { await saved.current(); } catch {}
      if (alive) timer = setTimeout(tick, ms);
    };
    timer = setTimeout(tick, ms);
    return () => { alive = false; clearTimeout(timer); };
  }, [ms, enabled]);
}

function goLogin() { window.location.assign('/login'); }

// ---------- server-side initial data (same process as server.mjs) ----------

export async function getServerSideProps(ctx) {
  const path = (ctx.req.url || '/').split('?')[0].replace(/\/+$/, '').slice(1);
  const view = VIEWS.includes(path) ? path : VIEWS.includes(ctx.query.view) ? ctx.query.view : 'login';
  const base = `http://127.0.0.1:${process.env.PORT || 3430}`;
  const headers = { cookie: ctx.req.headers.cookie || '' };
  const load = async url => {
    try {
      const r = await fetch(base + url, { headers });
      return { status: r.status, body: r.ok ? await r.json() : null };
    } catch { return { status: 0, body: null }; }
  };
  const today = bangkokToday();
  const [build, me] = await Promise.all([load('/api/build'), view === 'login' ? Promise.resolve({ status: 0, body: null }) : load('/api/me')]);
  if (view !== 'login' && me.status === 401) return { redirect: { destination: '/login', permanent: false } };
  if (view !== 'login' && me.body && !VIEW_ROLES[view].includes(me.body.role)) {
    ctx.res.statusCode = 403;
    return { props: { view, today, build: build.body, me: me.body, initial: null, forbidden: true } };
  }
  let initial = null;
  if (view === 'results') initial = (await load('/api/items')).body;
  if (view === 'report') initial = (await load(`/api/report?date=${today}`)).body;
  if (view === 'telemetry') initial = (await load('/api/telemetry')).body;
  return { props: { view, today, build: build.body, me: me.body, initial } };
}

// ---------- shared layout ----------

const TITLES = { login: 'เข้าสู่ระบบ', submit: 'ส่งใบเสร็จ', results: 'ผลการอ่านใบเสร็จ', report: 'รายงานรายวัน', telemetry: 'สถานะระบบ' };

function Layout({ view, me, build, children }) {
  const logout = async () => {
    try { await getJson('/api/logout', { method: 'POST' }); } catch {}
    goLogin();
  };
  return (
    <>
      <Head>
        <title>{`${TITLES[view]} · ReceiptRush`}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="page">
        <header className="top">
          <a className="brand" href={me ? '/' : '/login'}>
            <img data-testid="app-logo" src="/receiptrush-logo.png" alt="ReceiptRush" width="40" height="40" />
            <span>ReceiptRush <small>อ่านใบเสร็จเพื่อเบิกค่าใช้จ่าย</small></span>
          </a>
          {me && (
            <nav className="nav">
              {(NAV[me.role] || []).map(([href, label]) => (
                <a key={href} href={href} className={`/${view}` === href ? 'active' : ''}>{label}</a>
              ))}
              <span className="user" data-testid="nav-user">
                {me.username} · {ROLE_TH[me.role] || me.role}{me.unit ? ` · ${me.unit} ${UNIT_TH[me.unit] || ''}` : ''}
              </span>
              <button type="button" className="ghost" data-testid="nav-logout" onClick={logout}>ออกจากระบบ</button>
            </nav>
          )}
        </header>
        <main className="main">
          <h1>{TITLES[view]}</h1>
          {children}
        </main>
        <BuildStamp initial={build} />
      </div>
    </>
  );
}

// ---------- /login ----------

function LoginView() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await getJson('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (r.ok && r.body && r.body.home) { window.location.assign(r.body.home); return; }
      setError(messageFor(r.body, r.status));
    } catch {
      setError(MESSAGES.NETWORK);
    }
    setBusy(false);
  };

  return (
    <form className="card narrow" onSubmit={submit}>
      <label>ชื่อผู้ใช้
        <input data-testid="login-username" name="username" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} />
      </label>
      <label>รหัสผ่าน
        <input data-testid="login-password" name="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
      </label>
      {error && <p className="error" role="alert" data-testid="login-error">{error}</p>}
      <button type="submit" data-testid="login-submit" disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</button>
    </form>
  );
}

// ---------- /submit ----------

function SubmitView({ me }) {
  const fileRef = useRef(null);
  const [count, setCount] = useState(0);
  const [urgent, setUrgent] = useState(false);
  const [error, setError] = useState(null);
  const [accepted, setAccepted] = useState(null);
  const [busy, setBusy] = useState(false);

  const send = async event => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setAccepted(null);
    try {
      const form = new FormData();
      form.append('urgent', urgent ? 'true' : 'false');
      for (const file of Array.from((fileRef.current && fileRef.current.files) || [])) form.append('files', file, file.name);
      const r = await getJson('/api/batches', { method: 'POST', body: form });
      if (r.status === 401) { goLogin(); return; }
      if (r.ok) {
        setAccepted(r.body ? r.body.accepted : 0);
        if (fileRef.current) fileRef.current.value = '';
        setCount(0);
      } else {
        const retryAfter = r.status === 429 ? Number(r.headers.get('retry-after') || (r.body && r.body.retry_after) || 60) : null;
        setError({ text: messageFor(r.body, r.status, retryAfter), code: str(r.body && r.body.error), retryAfter });
      }
    } catch {
      setError({ text: MESSAGES.NETWORK, code: 'NETWORK', retryAfter: null });
    }
    setBusy(false);
  };

  return (
    <form className="card" onSubmit={send}>
      <p className="hint">
        {me && me.unit ? `${me.unit} ${UNIT_TH[me.unit] || ''} · ` : ''}
        ส่งได้ชุดละ 1–30 ภาพ (JPG หรือ PNG ไม่เกิน 5 MB ต่อภาพ) · ชุดด่วนไม่เกิน 5 ภาพ
      </p>
      <label>เลือกภาพใบเสร็จ
        <input ref={fileRef} data-testid="submit-files" name="files" type="file" multiple accept=".jpg,.jpeg,.png" onChange={e => setCount(e.target.files ? e.target.files.length : 0)} />
      </label>
      {count > 0 && <p className="hint">เลือกแล้ว {count} ภาพ</p>}
      <label className="check">
        <input data-testid="submit-urgent" name="urgent" type="checkbox" checked={urgent} onChange={e => setUrgent(e.target.checked)} />
        ด่วน (ทั้งชุด · ต้องปิดรอบเบิกวันนี้)
      </label>
      {error && <p className="error" role="alert" data-testid="submit-error" data-code={error.code} data-retry-after={str(error.retryAfter)}>{error.text}</p>}
      {accepted !== null && <p className="ok" role="status" data-testid="submit-ok" data-accepted={String(accepted)}>รับแล้ว {accepted} ภาพ · <a href="/results">ดูผลการอ่าน</a></p>}
      <button type="submit" data-testid="submit-send" disabled={busy}>{busy ? 'กำลังส่ง…' : 'ส่งใบเสร็จ'}</button>
    </form>
  );
}

// ---------- /results + model answer + override dialog ----------

function AnswerSummary({ answer }) {
  if (!answer) return <span className="hint">—</span>;
  return (
    <dl className="answer">
      <dt>ยอดรวม</dt><dd>{answer.total === null || answer.total === undefined ? 'อ่านไม่ได้' : money(answer.total)}</dd>
      <dt>รายการ</dt><dd>{str(answer.n_items)}</dd>
      <dt>ผลรวมรายการ</dt><dd>{money(answer.sum_items)}</dd>
      <dt>ความมั่นใจ</dt><dd>{str(answer.conf_pct)}%</dd>
    </dl>
  );
}

function OverrideNote({ override }) {
  if (!override) return null;
  return (
    <small className="note">
      แก้จาก {override.old_status} เป็น {override.new_status} โดย {str(override.by)} · {bangkokTime(override.at)} · เหตุผล: {override.reason}
    </small>
  );
}

// Model's original reply (raw.text) and the override history, from GET /api/items/:id.
function useItemDetail(id, enabled, version = '') {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    (async () => {
      try {
        const r = await getJson(`/api/items/${id}`);
        if (r.status === 401) { goLogin(); return; }
        if (!alive) return;
        if (r.ok && r.body) { setDetail(r.body); setError(''); } else setError(messageFor(r.body, r.status));
      } catch { if (alive) setError(MESSAGES.NETWORK); }
    })();
    return () => { alive = false; };
  }, [id, enabled, version]);
  return { detail, error };
}

function RawText({ detail, error }) {
  if (error) return <p className="error">{error}</p>;
  if (!detail) return <p className="hint">กำลังโหลด…</p>;
  const raw = detail.raw;
  return (
    <>
      <p className="hint">ข้อความตอบเดิมของโมเดล{raw && raw.completion_tokens ? ` (${raw.completion_tokens} token)` : ''}</p>
      <pre className="raw">{raw && raw.text ? raw.text : '(ไม่มีข้อความตอบ)'}</pre>
      {detail.item && detail.item.error && <p className="hint">สาเหตุครั้งสุดท้าย: {detail.item.error}</p>}
      {detail.overrides && detail.overrides.length > 0 && (
        <ul className="history">
          {detail.overrides.map((o, i) => (
            <li key={i}>{bangkokTime(o.at)} · {str(o.by)} แก้ {o.old_status} → {o.new_status} · {o.reason}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function RawDetails({ item }) {
  const [open, setOpen] = useState(false);
  const { detail, error } = useItemDetail(item.id, open && FINAL.includes(item.status), `${item.status}|${item.override ? item.override.at : ''}`);
  if (!FINAL.includes(item.status)) return <span className="hint">—</span>;
  return (
    <details onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>ดูคำตอบเดิม</summary>
      {open && <RawText detail={detail} error={error} />}
    </details>
  );
}

function OverrideDialog({ item, onClose, onSaved }) {
  const [status, setStatus] = useState(OVERRIDE_CHOICES.includes(item.status) ? item.status : 'OK');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { detail, error: detailError } = useItemDetail(item.id, true);
  const current = (detail && detail.item) || item;

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await getJson(`/api/items/${item.id}/override`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason }),
      });
      if (r.status === 401) { goLogin(); return; }
      if (r.ok && r.body && r.body.item) { onSaved(r.body.item); return; }
      setError(messageFor(r.body, r.status));
    } catch {
      setError(MESSAGES.NETWORK);
    }
    setBusy(false);
  };

  return (
    <div className="backdrop">
      <form className="card dialog" role="dialog" aria-modal="true" aria-labelledby="override-title" data-testid="override-dialog" data-id={String(item.id)} onSubmit={submit}>
        <h2 id="override-title">แก้ผล · <span className="mono">{item.item}</span></h2>
        <div className="original" data-testid="override-original" data-original-status={str(current.original_status)}>
          <p className="hint">
            สถานะที่ระบบตัดสิน <b>{STATUS_TH[current.original_status] || str(current.original_status)} ({str(current.original_status)})</b>
            {' '}· สถานะปัจจุบัน <b>{STATUS_TH[current.status] || current.status} ({current.status})</b>
          </p>
          <AnswerSummary answer={current.answer} />
          <RawText detail={detail} error={detailError} />
        </div>
        <label>สถานะใหม่
          <select data-testid="override-status" value={status} onChange={e => setStatus(e.target.value)}>
            {OVERRIDE_CHOICES.map(s => <option key={s} value={s}>{s} · {STATUS_TH[s]}</option>)}
          </select>
        </label>
        <label>เหตุผล (อย่างน้อย 10 ตัวอักษร)
          <textarea data-testid="override-reason" rows={3} value={reason} onChange={e => setReason(e.target.value)} />
        </label>
        {error && <p className="error" role="alert" data-testid="override-error">{error}</p>}
        <div className="row">
          <button type="submit" data-testid="override-submit" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึกการแก้ผล'}</button>
          <button type="button" className="ghost" data-testid="override-cancel" onClick={onClose}>ยกเลิก</button>
        </div>
      </form>
    </div>
  );
}

function ResultsView({ me, initial }) {
  const [items, setItems] = useState(initial ? initial.items : null);
  const [editing, setEditing] = useState(null);
  const canOverride = !!me && me.role === 'reviewer';

  const refresh = useCallback(async () => {
    const r = await getJson('/api/items');
    if (r.status === 401) { goLogin(); return; }
    if (r.ok && r.body) setItems(r.body.items);
  }, []);
  useEffect(() => { if (!initial) refresh().catch(() => {}); }, [initial, refresh]);
  usePoll(refresh, 1000);

  const saved = item => {
    setItems(list => (list || []).map(x => (x.id === item.id ? item : x)));
    setEditing(null);
  };

  if (items === null) return <p className="hint">กำลังโหลด…</p>;
  return (
    <>
      <p className="hint">
        {canOverride ? 'ทุกแผนก' : `เฉพาะ ${me && me.unit ? `${me.unit} ${UNIT_TH[me.unit] || ''}` : 'แผนกของคุณ'}`}
        {' '}· ทั้งหมด {items.length} รายการ · รายการใหม่อยู่บน · ปรับปรุงทุก 1 วินาที · วงเงินต่อใบ 500,000
      </p>
      {items.length === 0 && <p className="empty" data-testid="results-empty">ยังไม่มีรายการ</p>}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>ไฟล์</th><th>แผนก</th><th>ด่วน</th><th>สถานะ</th><th>สถานะที่ระบบตัดสิน</th>
              <th>ยอดรวม</th><th>จำนวนรายการ</th><th>ผลรวมรายการ</th><th>ความมั่นใจ</th>
              <th>ลำดับหยิบ</th><th>ครั้งที่ส่ง</th><th>upstream</th><th>request id</th><th>เวลารับ</th>
              <th>คำตอบของโมเดล</th>
              {canOverride && <th>แก้ผล</th>}
            </tr>
          </thead>
          <tbody>
            {items.map(item => {
              const a = item.answer;
              return (
                <tr
                  key={item.id}
                  data-testid="result-row"
                  data-id={String(item.id)}
                  data-item={str(item.item)}
                  data-unit={str(item.unit)}
                  data-urgent={item.urgent ? 'true' : 'false'}
                  data-status={str(item.status)}
                  data-original-status={str(item.original_status)}
                  data-seq={str(item.seq)}
                  data-attempts={String(item.attempts ?? 0)}
                  data-upstream={str(item.upstream)}
                  data-request-id={str(item.request_id)}
                  data-total={ans(a, 'total')}
                  data-n-items={ans(a, 'n_items')}
                  data-sum-items={ans(a, 'sum_items')}
                  data-conf-pct={ans(a, 'conf_pct')}
                >
                  <td className="mono">{item.item}</td>
                  <td>{item.unit}</td>
                  <td>{item.urgent ? 'ด่วน' : 'ปกติ'}</td>
                  <td>
                    <span className={`badge s-${item.status}`}>{STATUS_TH[item.status] || item.status}</span>
                    <OverrideNote override={item.override} />
                  </td>
                  <td>{item.original_status ? <span className={`badge s-${item.original_status}`}>{STATUS_TH[item.original_status] || item.original_status}</span> : ''}</td>
                  <td className="num">{a ? (a.total === null ? 'อ่านไม่ได้' : money(a.total)) : ''}</td>
                  <td className="num">{a ? str(a.n_items) : ''}</td>
                  <td className="num">{a ? money(a.sum_items) : ''}</td>
                  <td className="num">{a ? `${str(a.conf_pct)}%` : ''}</td>
                  <td>{str(item.seq)}</td>
                  <td>{item.attempts ?? 0}</td>
                  <td className="mono">{str(item.upstream)}</td>
                  <td className="mono small">{str(item.request_id)}</td>
                  <td>{bangkokTime(item.received_at)}</td>
                  <td><RawDetails item={item} /></td>
                  {canOverride && (
                    <td>
                      <button type="button" className="small-btn" data-testid="override-open" disabled={!FINAL.includes(item.status)} onClick={() => setEditing(item)}>แก้ผล</button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {editing && <OverrideDialog item={editing} onClose={() => setEditing(null)} onSaved={saved} />}
    </>
  );
}

// ---------- /report ----------

function ReportView({ today, initial }) {
  const [date, setDate] = useState(today);
  const [data, setData] = useState(initial && initial.date === today ? initial : null);
  const [error, setError] = useState('');
  const dateRef = useRef(date);
  dateRef.current = date;

  const refresh = useCallback(async () => {
    const wanted = dateRef.current;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(wanted)) return;
    const r = await getJson(`/api/report?date=${encodeURIComponent(wanted)}`);
    if (r.status === 401) { goLogin(); return; }
    if (wanted !== dateRef.current) return;
    if (r.ok && r.body) { setData(r.body); setError(''); } else setError(messageFor(r.body, r.status));
  }, []);
  useEffect(() => { refresh().catch(() => {}); }, [date, refresh]);
  usePoll(refresh, 1000);

  const csvDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : today;
  const rows = data && data.date === date ? data.rows : [];
  return (
    <>
      <div className="card row">
        <label>วันที่ (เวลาไทย)
          <input data-testid="report-date" type="date" value={date} onChange={e => setDate(e.target.value)} />
        </label>
        <a className="button" data-testid="report-export-csv" href={`/api/report.csv?date=${encodeURIComponent(csvDate)}`} download={`report-${csvDate}.csv`}>ดาวน์โหลด CSV</a>
        <span className="hint">อัตราปกติ = ปกติ ÷ (ปกติ + เตือน + แจ้งเตือน) · ไม่นับอ่านยอดรวมไม่ได้และผิดพลาด · ต่ำกว่า {data ? data.threshold : '80.0'}% แสดงเป็นสีแดง</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <table>
        <thead>
          <tr><th>แผนก</th><th>ทั้งหมด</th><th>ปกติ</th><th>เตือน</th><th>แจ้งเตือน</th><th>อ่านยอดรวมไม่ได้</th><th>ผิดพลาด</th><th>อัตราปกติ (%)</th></tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr
              key={row.unit}
              className={row.alert_flag === 'red' ? 'red' : ''}
              data-testid="report-row"
              data-date={date}
              data-unit={str(row.unit)}
              data-ok-rate={str(row.ok_rate)}
              data-alert={row.alert_flag === 'red' ? 'red' : 'none'}
              data-total={String(row.total)}
              data-n-ok={String(row.ok)}
              data-n-warn={String(row.warn)}
              data-n-alert={String(row.alert)}
              data-n-invalid={String(row.invalid)}
              data-n-error={String(row.error)}
            >
              <td>{row.unit} {UNIT_TH[row.unit] || ''}</td><td>{row.total}</td><td>{row.ok}</td><td>{row.warn}</td><td>{row.alert}</td>
              <td>{row.invalid}</td><td>{row.error}</td><td className="rate">{row.ok_rate}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

// ---------- /telemetry (no receipt names or amounts · US-21) ----------

function TelemetryView({ initial }) {
  const [data, setData] = useState(initial);
  const refresh = useCallback(async () => {
    const r = await getJson('/api/telemetry');
    if (r.status === 401) { goLogin(); return; }
    if (r.ok && r.body) setData(r.body);
  }, []);
  useEffect(() => { if (!initial) refresh().catch(() => {}); }, [initial, refresh]);
  usePoll(refresh, 1000);

  if (!data) return <p className="hint">กำลังโหลด…</p>;
  const upstreams = [...(data.upstreams || [])].sort((a, b) => a.upstream.localeCompare(b.upstream, 'en', { numeric: true }));
  const paused = !!(data.dispatcher && data.dispatcher.paused);
  return (
    <>
      <div className="tiles">
        <div className="card tile">
          <span className="hint">ใบเสร็จปกติที่รอคิวและกำลังอ่าน (เพดาน 200)</span>
          <strong data-testid="telemetry-pending" data-value={String(data.pending)}>{String(data.pending)}</strong>
        </div>
        <div className="card tile">
          <span className="hint">Dispatcher</span>
          <strong data-testid="telemetry-paused" data-paused={paused ? 'true' : 'false'}>{paused ? 'หยุดชั่วคราว' : 'ทำงาน'}</strong>
          {data.dispatcher && <span className="hint">เลขหยิบล่าสุด {data.dispatcher.last_seq} · ด่วนติดกัน {data.dispatcher.urgent_streak}</span>}
        </div>
      </div>
      <table>
        <thead>
          <tr><th>upstream</th><th>สถานะ</th><th>จำนวนคำตอบ</th><th>HTTP ล่าสุด</th><th>ตอบสำเร็จล่าสุด</th></tr>
        </thead>
        <tbody>
          {upstreams.map(u => (
            <tr key={u.upstream} data-testid="upstream-row" data-upstream={u.upstream} data-state={u.state === 'down' ? 'down' : 'up'} data-count={String(u.count)}>
              <td className="mono">{u.upstream}</td>
              <td><span className={`badge ${u.state === 'down' ? 's-ALERT' : 's-OK'}`}>{u.state === 'down' ? 'ล่ม (down)' : 'ทำงาน (up)'}</span></td>
              <td>{u.count}</td>
              <td>{str(u.last_status)}</td>
              <td>{bangkokTime(u.last_ok_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

// ---------- page ----------

export default function ReceiptRushPage({ view = 'login', today, build = null, me = null, initial = null, forbidden = false }) {
  const day = today || bangkokToday();
  if (forbidden) {
    return (
      <Layout view={view} me={me} build={build}>
        <p className="error" role="alert" data-testid="forbidden-message">ไม่มีสิทธิ์เข้าหน้านี้</p>
      </Layout>
    );
  }
  return (
    <Layout view={view} me={me} build={build}>
      {view === 'login' && <LoginView />}
      {view === 'submit' && <SubmitView me={me} />}
      {view === 'results' && <ResultsView me={me} initial={initial} />}
      {view === 'report' && <ReportView today={day} initial={initial} />}
      {view === 'telemetry' && <TelemetryView initial={initial} />}
    </Layout>
  );
}

const CSS = `
*{box-sizing:border-box}
body{margin:0;font-family:"Sarabun","Noto Sans Thai",Tahoma,system-ui,sans-serif;background:#f5f7f4;color:#1f2a24}
a{color:#17663f}
.page{min-height:100vh;display:flex;flex-direction:column}
.top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:10px 20px;background:#1d4a35;color:#fff}
.brand{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-weight:700;font-size:1.15rem}
.brand img{border-radius:8px;background:#fff;object-fit:contain}
.brand small{display:block;font-weight:400;font-size:.75rem;opacity:.8}
.nav{display:flex;flex-wrap:wrap;align-items:center;gap:14px}
.nav a{color:#d9eee2;text-decoration:none;padding:4px 2px;border-bottom:2px solid transparent}
.nav a.active{color:#fff;border-bottom-color:#f2b632}
.user{font-size:.85rem;opacity:.85}
.main{flex:1;padding:20px;max-width:1500px;width:100%;margin:0 auto}
h1{margin:0 0 16px;font-size:1.5rem}
h2{margin:0 0 8px;font-size:1.15rem}
.card{background:#fff;border:1px solid #d6e0d9;border-radius:10px;padding:16px;margin-bottom:16px;display:flex;flex-direction:column;gap:12px}
.card.narrow{max-width:380px}
.card.row,.row{flex-direction:row;flex-wrap:wrap;align-items:flex-end;gap:12px}
label{display:flex;flex-direction:column;gap:4px;font-weight:600}
label.check{flex-direction:row;align-items:center;gap:8px}
input,select,textarea{font:inherit;padding:7px 9px;border:1px solid #b5c4ba;border-radius:6px;background:#fff}
button,.button{font:inherit;padding:8px 16px;border:0;border-radius:6px;background:#17663f;color:#fff;cursor:pointer;text-decoration:none;display:inline-block}
button:disabled{background:#a3b8ab;cursor:not-allowed}
button.ghost{background:transparent;border:1px solid currentColor;color:inherit}
.top button.ghost{color:#fff}
.small-btn{padding:3px 10px;font-size:.85rem}
.error{margin:0;padding:8px 10px;border-radius:6px;background:#fdecea;color:#a3211a;font-weight:600}
.ok{margin:0;padding:8px 10px;border-radius:6px;background:#e5f5ea;color:#1d6b32;font-weight:600}
.hint{margin:0;color:#56655b;font-size:.9rem;font-weight:400}
.empty{padding:40px;text-align:center;color:#56655b;background:#fff;border:1px dashed #b5c4ba;border-radius:10px}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #d6e0d9;font-size:.9rem}
th,td{padding:6px 8px;border-bottom:1px solid #e4ebe5;text-align:left;vertical-align:top}
th{background:#edf3ee;font-weight:600;white-space:nowrap}
td.num{text-align:right;white-space:nowrap}
.mono{font-family:ui-monospace,Consolas,monospace}
.small{font-size:.75rem;word-break:break-all}
.note{display:block;color:#56655b;max-width:260px}
.badge{display:inline-block;padding:1px 8px;border-radius:10px;font-size:.8rem;font-weight:600;background:#e4ebe5}
.s-OK{background:#dff3e4;color:#1d6b32}.s-WARN{background:#fff1cc;color:#7a5800}.s-ALERT{background:#fde0dd;color:#a3211a}
.s-INVALID{background:#ece3f7;color:#55307e}.s-ERROR{background:#3b4652;color:#fff}.s-PROCESSING{background:#dcebfb;color:#0b5cad}
details summary{cursor:pointer;color:#17663f;white-space:nowrap}
pre.raw{margin:4px 0;padding:8px;max-width:420px;max-height:220px;overflow:auto;background:#f3f5f2;border:1px solid #d6e0d9;border-radius:6px;font-size:.78rem;white-space:pre-wrap;word-break:break-all}
.history{margin:4px 0;padding-left:18px;font-size:.8rem;color:#56655b}
.answer{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;margin:0;font-size:.9rem}
.answer dt{color:#56655b}.answer dd{margin:0;font-weight:600}
.original{display:flex;flex-direction:column;gap:6px;padding:10px;background:#f8faf8;border:1px solid #e4ebe5;border-radius:8px}
.original pre.raw{max-width:none}
tr.red td{background:#fde0dd;color:#a3211a}
tr.red td.rate{font-weight:700}
.tiles{display:flex;flex-wrap:wrap;gap:16px}
.tile{min-width:240px}
.tile strong{font-size:2rem}
.backdrop{position:fixed;inset:0;background:rgba(10,25,15,.45);display:flex;align-items:center;justify-content:center;padding:16px;z-index:10}
.dialog{width:100%;max-width:560px;max-height:92vh;overflow:auto;margin:0}
.stamp{padding:8px 20px;background:#e4ebe5;color:#34433a;font-family:ui-monospace,Consolas,monospace;font-size:.8rem;text-align:center}
`;

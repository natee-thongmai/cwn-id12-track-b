// TEST-PLAN §2.1 predicates as Rec checks: STD · ACC · REJ-API · REJ-UI · SEQ
import { items, sleep, THAI } from './rr.mjs';

export const firstRow = (rows, f) => rows.find(r => r.item === f) || null;   // ROW(f): top-most row (= newest)

// STD(f, S): one check per row, actual = the attributes that differ (or "all match")
export function std(rec, rows, f, S, { urgent = 'false', unit = 'U1', attempts = '1' } = {}) {
  const r = firstRow(rows, f);
  if (!r) return rec.check(`STD(${f}, ${S})`, 'row exists', 'no row', false);
  const bad = [];
  if (r.status !== S) bad.push(`status=${r.status}`);
  if (r.original !== S) bad.push(`original=${r.original}`);
  if (r.attempts !== attempts) bad.push(`attempts=${r.attempts}`);
  if (r.urgent !== urgent) bad.push(`urgent=${r.urgent}`);
  if (r.unit !== unit) bad.push(`unit=${r.unit}`);
  if (!/^[1-9][0-9]*$/.test(r.seq || '')) bad.push(`seq=${r.seq}`);
  if (!/^127\.0\.0\.1:800[12]$/.test(r.upstream || '')) bad.push(`upstream=${r.upstream}`);
  if (!/^[0-9a-f]{32}$/.test(r.rid || '')) bad.push(`request-id=${r.rid}`);
  return rec.check(`STD(${f}, ${S})`, `status=original=${S} attempts=${attempts} urgent=${urgent} unit=${unit} seq/upstream/rid ok`,
    bad.length ? bad.join(' ') : `all match (seq ${r.seq} · ${r.upstream})`, bad.length === 0);
}

// ACC(n) on the POST /api/batches response (+ every file of the batch has a ROW, checked by the caller with rows)
export function acc(rec, resp, n, label = '') {
  const j = resp.json || {};
  const okItems = Array.isArray(j.items) && j.items.length === n && j.items.every(i => i.status === 'QUEUED');
  return rec.check(`ACC(${n})${label}`, `201 · accepted=${n} · items=${n} all QUEUED`,
    `${resp.status} · accepted=${j.accepted} · items=${Array.isArray(j.items) ? j.items.length : '-'}${okItems ? ' all QUEUED' : ''}`,
    resp.status === 201 && j.accepted === n && okItems);
}
export function rowsExist(rec, rows, names, label = 'ROW of every file') {
  const missing = names.filter(f => !firstRow(rows, f));
  return rec.check(label, `${names.length} rows`, missing.length ? `missing ${missing.length}: ${missing.slice(0, 4).join(' ')}` : `${names.length} rows`, missing.length === 0);
}

// REJ-API(http, code): (a) status (b) error code (c) Thai message (d) item count unchanged 5 s later
export async function rejApi(rec, resp, http, code, reviewerCtx, before, label = '') {
  const j = resp.json || {};
  rec.check(`REJ-API(a)${label} HTTP`, http, resp.status);
  rec.check(`REJ-API(b)${label} error`, code, j.error ?? null);
  rec.check(`REJ-API(c)${label} Thai message`, 'Thai text', String(j.message ?? ''), typeof j.message === 'string' && THAI.test(j.message));
  await sleep(5000);
  const after = (await items(reviewerCtx)).length;
  return rec.check(`REJ-API(d)${label} items before = after 5 s`, before, after);
}
// REJ-UI: (e) one visible submit-error within 5 s (f) Thai text (g) no visible submit-ok
export async function rejUi(rec, page) {
  const err = page.getByTestId('submit-error');
  const visible = await err.first().waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
  const count = await err.count();
  rec.check('REJ-UI(e) submit-error count 1 and visible', '1 visible', `${count}${visible ? ' visible' : ' not visible'}`, count === 1 && visible);
  const text = visible ? await err.first().innerText() : '';
  rec.check('REJ-UI(f) Thai text', 'Thai text', text, THAI.test(text));
  const okVis = await page.getByTestId('submit-ok').isVisible().catch(() => false);
  return rec.check('REJ-UI(g) submit-ok not visible', false, okVis);
}

// SEQ(batch): data-item ordered by Number(data-seq) · plus all rows after reset have seq 1..N
export function seqOf(rows) {
  return rows.filter(r => r.seq).sort((a, b) => Number(a.seq) - Number(b.seq));
}
export function seqContiguous(rec, rows) {
  const s = rows.map(r => Number(r.seq)).sort((a, b) => a - b);
  const want = Array.from({ length: rows.length }, (_, k) => k + 1);
  return rec.check(`data-seq = 1..${rows.length}`, want.join(','), s.join(','));
}

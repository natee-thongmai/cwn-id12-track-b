// Judges that read files produced outside this Playwright run (TEST-PLAN §4.10 · §4.11 · §4.12):
// TC-BUG-1 (rounds B + C) · TC-AI-4 … TC-AI-7 (round G · files from the rented machine) · TC-SEC-1 (steps (0)–(5))
import fs from 'node:fs';
import path from 'node:path';
import { test, tc } from '../lib/tc.mjs';
import { WORK, REPO, EVID, sh } from '../lib/rr.mjs';

const RULE = id => (/^TC-(R[1-4]|G[3-6])-/.exec(id) || [])[1] || null;
const readJson = p => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null);

test.describe('judges', () => {
  tc('TC-BUG-1', 'BUG_MODE=1 fails ≥ 3 rules · round C passes them (V17)', 'E2E (รอบ B + C)', async ({ browser, rec }) => {
    const dir = path.join(WORK, 'hw/test/evidence');
    const b = readJson(path.join(dir, 'bughunt/summary.json')), c = readJson(path.join(dir, 'round-c/summary.json'));
    rec.check('round B summary exists (hw/test/evidence/bughunt/summary.json)', true, !!b);
    rec.check('round C summary exists (hw/test/evidence/round-c/summary.json)', true, !!c);
    const failedB = b ? b.failed : [];
    const rules = [...new Set(failedB.map(RULE).filter(Boolean))].sort();
    rec.check('(1) distinct rules among round B failures ≥ 3', '≥ 3', `${rules.length}: ${rules.join(' ')}`, rules.length >= 3);
    const notC = c ? failedB.filter(id => (c.verdicts || {})[id] !== 'PASS') : failedB;
    rec.check('(2) every round B failure passes in round C', 0, notC.length);
    rec.note(`round B failed TCs (${failedB.length}): ${failedB.join(' ')}`);
    if (notC.length) rec.note(`not passed in round C: ${notC.join(' ')}`);
    await rec.card(browser, { heading: 'TC-BUG-1 · hw/test/evidence/bughunt/ + round-c/', body: `round B (BUG_MODE=1): ${b ? `${b.total} TCs run · ${failedB.length} failed` : 'missing'}\nfailed: ${failedB.join(' ')}\nrules (prefix map R1–R4 · G3–G6): ${rules.join(' ')}\nother failures (not counted): ${failedB.filter(x => !RULE(x)).join(' ') || '-'}\n\nround C (BUG_MODE=0): ${c ? `${c.total} TCs re-run · verdicts ${JSON.stringify(c.verdicts)}` : 'missing'}`, hold: 7 });
  });

  const G = [
    ['TC-AI-4', 'predictions · manifest · answer from raw · COMPARE (round G)', ['hw/results/quality/manifest.csv', 'hw/results/quality/baseline_predictions.jsonl', 'hw/results/quality/predictions.jsonl', 'hw/results/train/val_predictions.jsonl', 'hw/results/train/COMPARE.md']],
    ['TC-AI-5', 'summary.json recomputed from loadgen_raw.jsonl (round G)', ['hw/results/serving/loadgen_raw.jsonl', 'hw/results/serving/failover_timeline.json', 'hw/results/serving/summary.json']],
    ['TC-AI-6', 'cost.md vs vast_billing.csv · instances_empty.txt (round G)', ['hw/results/cost.md', 'evidence-live:evidence/live/vast_billing.csv', 'evidence-live:evidence/live/instances_empty.txt', 'evidence-live:evidence/live/heartbeat.jsonl']],
    ['TC-AI-7', 'split.json · train-config.json · train/val logs (round G)', ['hw/results/train/split.json', 'hw/results/train/train-config.json', 'hw/results/train/train-log.csv', 'hw/results/train/val-log.csv']],
  ];
  for (const [id, title, files] of G) {
    tc(id, title, 'GPU', async ({ browser, rec }) => {
      const lines = [];
      for (const f of files) {
        let ok;
        if (f.startsWith('evidence-live:')) ok = sh(`git cat-file -e evidence-live:${f.slice(14)} 2>/dev/null`, { cwd: WORK }).code === 0;
        else ok = fs.existsSync(path.join(WORK, f));
        rec.check(`input file ${f}`, 'exists', ok ? 'exists' : 'missing', ok);
        lines.push(`${ok ? 'exists ' : 'missing'} ${f}`);
      }
      rec.note('ยังไม่รัน (รอระยะ C): the rented-GPU phases M/C/E have not run yet (no GPU in this build stage) · TEST-PLAN §2.2 counts this as not passed');
      await rec.card(browser, { heading: `${id} · round G inputs`, body: `${lines.join('\n')}\n\nverdict rule (TEST-PLAN §2.2): before the rental the result is "ยังไม่รัน (รอระยะ C)" = not passed (EX-8 – EX-10)`, hold: 5 });
    });
  }

  tc('TC-SEC-1', 'no secret in any blob / name / Release asset · media reviewed', 'SYS', async ({ browser, rec }) => {
    const logs = path.join(EVID, 'logs');
    const out1 = fs.existsSync(path.join(logs, 'sec-check-1.txt')) ? fs.readFileSync(path.join(logs, 'sec-check-1.txt'), 'utf8') : '';
    const meta = readJson(path.join(logs, 'sec-check-meta.json')) || {};
    const L = out1.split('\n');
    rec.check('(0) PREP-CLONE by the owner after the rental (PREP PASS C=<C>)', 'owner run', meta.prep_line || 'not run', /^PREP PASS C=[0-9a-f]{40} refs=\d+$/.test(meta.prep_line || '') && meta.prep_by_owner === true);
    if (meta.prep_line) rec.note(`rehearsal (0) by B14 without REMOTE: ${meta.prep_line} (C = test snapshot, not the post-rental commit)`);
    rec.check('(1) sec-check.sh exit code', 3, meta.exit1 ?? null);
    for (const want of ['PRE-1 PASS', 'PRE-2 PASS text', 'PRE-2 PASS binary', 'SEC-A-META PASS n=0', 'SEC-A PASS n=0', 'SEC-C PASS n=0', 'SEC-D PASS n=0', 'SEC-E PASS n=0', 'SEC-E-LFS PASS n=0', 'SEC-F PASS n=0',
      'SEC-B-META SKIP (owner runs with SECRETS_FILE)', 'PATHS withheld (shown only after SEC-META-CTRL, SEC-A-META and SEC-B-META PASS)']) {
      rec.check(`(1) line "${want}"`, true, L.some(l => l === want || l.startsWith(want + ' ') || (want.startsWith('PRE-1') && l.startsWith('PRE-1 PASS'))));
    }
    const media = L.filter(l => /^  media(-skip)?: /.test(l)).length, withheld = L.filter(l => /^  media(-skip)?: [0-9a-f]{40} [0-9a-f]{40} \[path withheld\]$/.test(l)).length;
    rec.check('(1) every media line ends with [path withheld]', media, withheld);
    rec.check('(1) no line with FAIL', 0, L.filter(l => /FAIL/.test(l)).length);
    rec.check('(2) owner run with SECRETS_FILE + RELEASE_ASSET → exit 0 · TC-SEC-1 PASS', 'owner run', 'not run (needs the owner secrets file and Release asset adapter.tar.gz)', false);
    rec.check('(3) MEDIA-OPEN on (2) · OPENED N of N', 'run', 'not run (needs /tmp/sec-check-2.txt of (2) and ffmpeg/ffprobe, which this machine lacks)', false);
    rec.check('(4) record commit R = child of C · MEDIA-TABLE · REC-DIFF PASS', 'run', 'not run (after (2) and (3))', false);
    await rec.card(browser, { heading: 'TC-SEC-1 · step (1) output (B14 rehearsal in a scan clone)', body: `${meta.prep_line ? meta.prep_line + '\n' : ''}$ bash hw/test/e2e/sec-check.sh > /tmp/sec-check-1.txt; echo $? → ${meta.exit1}\n${L.filter(l => !/^  media/.test(l)).join('\n')}\n(media lines: ${media} · withheld: ${withheld})`, hold: 8 });
  });
});

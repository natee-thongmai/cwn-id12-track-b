// RU-UNIT · TEST-PLAN §4.2 · §4.5 · §4.6 · §4.8 · §4.10 · §4.12 · no web needed · commands run in the repo under test (RR_REPO)
// evidence = a terminal card (command · output · checks) recorded as the TC's GIF frames
import { test, tc } from '../lib/tc.mjs';
import { sh, REPO, DATA, E2E } from '../lib/rr.mjs';

const PNG = `${DATA}/r1/i2_s499999_t499999.jpg`;
const run = cmd => { const r = sh(`export PYTHONDONTWRITEBYTECODE=1; ${cmd}`, { cwd: REPO }); return r; };
const js = which => { const r = run(`node ${E2E}/unit/js_units.mjs ${REPO} ${which} ${PNG}`); return { r, j: JSON.parse(r.stdout.trim().split('\n').pop() || '{}') }; };
const py = which => { const r = run(`python3 -I ${E2E}/unit/py_units.py ${REPO} ${which}`); return { r, j: JSON.parse(r.stdout.trim().split('\n').pop() || '{}') }; };
const card = (rec, browser, heading, cmd, r) => rec.card(browser, { heading, body: `$ ${cmd}\nexit ${r.code}\n${r.out}`.slice(0, 8000), hold: 5 });

test.describe('RU-UNIT', () => {
  tc('TC-VEC-1', 'node --test hw/app/web/test/', 'UNIT', async ({ browser, rec }) => {
    const cmd = 'node --test hw/app/web/test/';
    const r = run(cmd);
    rec.check('exit code', 0, r.code);
    rec.check('node summary has "# fail 0"', true, /^# fail 0$/m.test(r.out));
    // supplementary (not part of the verdict): the same suite through a glob, as in hw/app/web/package.json "test"
    const g = run('node --test hw/app/web/test/*.test.mjs');
    const sum = (g.out.match(/^# (tests|pass|fail|skipped) \d+$/gm) || []).join(' · ');
    rec.note(`supplementary: node --test hw/app/web/test/*.test.mjs → exit ${g.code} · ${sum}`);
    await card(rec, browser, 'UNIT (as written in TEST-PLAN)', cmd, r);
    await card(rec, browser, 'supplementary · glob form', 'node --test hw/app/web/test/*.test.mjs', { code: g.code, out: g.out.split('\n').slice(-12).join('\n') });
  });
  tc('TC-VEC-2', 'python3 -m unittest discover (train · eval · loadgen)', 'UNIT', async ({ browser, rec }) => {
    const parts = [];
    for (const d of ['train', 'eval', 'loadgen']) {
      const cmd = `python3 -m unittest discover -s hw/app/ai/${d} -p "test_*.py"`;
      const r = run(cmd); const lines = r.out.trim().split('\n'); const ran = /Ran (\d+) test/.exec(r.out);
      rec.check(`${d}: exit code`, 0, r.code);
      rec.check(`${d}: last line starts with OK`, true, /^OK/.test(lines[lines.length - 1] || ''));
      rec.check(`${d}: Ran N ≥ 1`, '≥ 1', ran ? Number(ran[1]) : 0, !!ran && Number(ran[1]) >= 1);
      parts.push(`$ ${cmd}\nexit ${r.code}\n${lines.slice(-4).join('\n')}`);
    }
    await rec.card(browser, { heading: 'UNIT python unittest', body: parts.join('\n\n'), hold: 5 });
  });
  tc('TC-ANS-1', 'decideStatus(total 0) → INVALID', 'UNIT', async ({ browser, rec }) => {
    const { r, j } = js('ANS'); rec.check('decideStatus({"total":0,"n_items":2,"sum_items":0,"conf_pct":90})', 'INVALID', j.ans1);
    await card(rec, browser, 'UNIT hw/app/web/lib/rules.mjs', `node unit/js_units.mjs <repo> ANS`, r);
  });
  tc('TC-ANS-2', 'decideStatus(null) → ERROR', 'UNIT', async ({ browser, rec }) => {
    const { r, j } = js('ANS'); rec.check('decideStatus(null)', 'ERROR', j.ans2);
    await card(rec, browser, 'UNIT hw/app/web/lib/rules.mjs', `node unit/js_units.mjs <repo> ANS`, r);
  });
  tc('TC-ANS-3', 'moneyToInt / parseModelText · JS = Python', 'UNIT', async ({ browser, rec }) => {
    const { r, j } = js('ANS'), p = py('ANS3');
    const wantM = [60000, 1346000, null, null, null], wantT = [600, 60000];
    rec.check('JS moneyToInt("60.000","Rp 1,346,000","abc","",null)', wantM, j.ans3_money);
    rec.check('JS parseModelText(total 60.0 · 60000).total', wantT, j.ans3_total);
    for (const k of ['train_textrules', 'eval_rules']) {
      rec.check(`Python ${k}.money_to_int`, wantM, p.j[k] && p.j[k].money);
      rec.check(`Python ${k}.parse_model_text().total`, wantT, p.j[k] && p.j[k].total);
    }
    await rec.card(browser, { heading: 'UNIT JS + Python', body: `$ node unit/js_units.mjs <repo> ANS\n${r.out}\n$ python3 -I unit/py_units.py <repo> ANS3\n${p.r.out}`, hold: 5 });
  });
  tc('TC-ANS-4', 'parseModelText truncation · confPct', 'UNIT', async ({ browser, rec }) => {
    const { r, j } = js('ANS'); const a = j.ans4 || {};
    rec.check('(a) 511 tokens → total 5 · n_items 1 · sum_items 5', [5, 1, 5], a.a ? [a.a.total, a.a.n_items, a.a.sum_items] : null);
    rec.check('(b) 512 tokens → null', null, a.b);
    rec.check('(c) {"items": [ → null', null, a.c);
    rec.check('(d) confPct([])', 100, a.d);
    rec.check('(e) confPct([{logprob:-1}])', 36, a.e);
    await card(rec, browser, 'UNIT hw/app/web/lib/rules.mjs', `node unit/js_units.mjs <repo> ANS`, r);
  });
  tc('TC-G5-8', 'g5AfterAttempt · callModel timeout · limits', 'UNIT', async ({ browser, rec }) => {
    const { r, j } = js('G5');
    rec.check('g5AfterAttempt (1,f) (2,f) (3,f) (3,t)', ['RETRY', 'RETRY', 'ERROR', 'SUCCESS'], j.g5);
    rec.check('callModel(hanging fetch, timeout 50) → error timeout ≤ 1000 ms', [false, 'timeout', true], j.call ? [j.call.ok, j.call.error, j.call.ms <= 1000] : null);
    rec.check('LIMITS.ATTEMPT_TIMEOUT_MS · MAX_ATTEMPTS', [60000, 3], j.limits ? [j.limits.ATTEMPT_TIMEOUT_MS, j.limits.MAX_ATTEMPTS] : null);
    rec.check('.env.example AI_TIMEOUT_MS=', ['AI_TIMEOUT_MS=60000'], j.env);
    await card(rec, browser, 'UNIT rules.mjs + dispatcher.mjs', `node unit/js_units.mjs <repo> G5 <69-byte png>`, r);
  });
  tc('TC-G6-10', 'g6Check vector', 'UNIT', async ({ browser, rec }) => {
    const { r, j } = js('G6'); const g = j.g6 || [];
    rec.check('ok for (198,1) (190,10) (199,1) (200,1) (200,8) (200,9) (200,5,urgent)', [true, true, true, false, false, false, true], g.map(x => x.ok));
    rec.check('retry_after of the 3 false', [60, 60, 120], g.filter(x => !x.ok).map(x => x.retry_after));
    await card(rec, browser, 'UNIT hw/app/web/lib/rules.mjs', `node unit/js_units.mjs <repo> G6`, r);
  });
  tc('TC-G9-6', 'g9OkRate · g10Alert vector', 'UNIT', async ({ browser, rec }) => {
    const { r, j } = js('G9');
    rec.check('g9OkRate().text', ['66.7', '6.3', '90.0', '100.0', 'NA', '79.9', '80.1'], j.g9);
    rec.check('g10Alert(799, 800, 801, null)', ['red', 'none', 'none', 'none'], j.g10);
    await card(rec, browser, 'UNIT hw/app/web/lib/rules.mjs', `node unit/js_units.mjs <repo> G9`, r);
  });
  tc('TC-REQ-1', 'callModel request format to NGINX (fake server)', 'UNIT', async ({ browser, rec }) => {
    const cmd = `RR_REPO=${REPO} RR_PNG=${PNG} node --test ${E2E}/unit/req1.test.mjs`;
    const r = run(cmd);
    const m = /REQ1 (\{.*\})/.exec(r.out); const j = m ? JSON.parse(m[1]) : {};
    rec.check('node --test exit · # fail 0', [0, true], [r.code, /^# fail 0$/m.test(r.out)]);
    rec.check('method · path', ['POST', '/v1/chat/completions'], [j.method, j.path]);
    rec.check('authorization · x-attempt · x-item-name', ['Bearer k-test', '2', 'i2_s1_t1%20%E0%B8%81.png'], [j.authorization, j.x_attempt, j.x_item_name]);
    rec.check('stream · temperature · max_tokens · logprobs · top_logprobs · include_usage · model', [true, 0, 512, true, 1, true, 'trained'], [j.stream, j.temperature, j.max_tokens, j.logprobs, j.top_logprobs, j.include_usage, j.model]);
    rec.check('image_url data:image/png;base64, · sha256 equal · callModel ok', ['data:image/png;base64,', true, true], [j.data_url_prefix, j.sha_equal, j.ok]);
    await card(rec, browser, 'UNIT node --test (fake SSE server)', cmd.replace(REPO, '<repo>'), r);
  });
  tc('TC-AI-1', 'max_tokens 512 everywhere · prompt.md blocks · loadPrompt', 'SCR', async ({ browser, rec }) => {
    const a = run('bash hw/test/e2e/checks.sh ai1');
    const lines = a.stdout.trim().split('\n');
    rec.check('(a) AI1-RE: exactly 2 lines', 2, lines.length);
    rec.check('(a) line 1 ~ ^ *[0-9]+ 512$', 'match', lines[0], /^ *[0-9]+ 512$/.test(lines[0] || ''));
    rec.check('(a) line 2', 'rc=0 0 0 0', lines[1]);
    const fs = await import('node:fs'); const pm = fs.readFileSync(`${REPO}/hw/results/train/prompt.md`, 'utf8').split('\n');
    rec.check('(b) lines "```system" · "```user"', [1, 1], [pm.filter(l => l === '```system').length, pm.filter(l => l === '```user').length]);
    const { r, j } = js('PROMPT');
    rec.check('(c) loadPrompt → system/user length > 0', [true, true], [j.prompt && j.prompt.system_len > 0, j.prompt && j.prompt.user_len > 0]);
    await rec.card(browser, { heading: 'SCR', body: `$ bash hw/test/e2e/checks.sh ai1   (AI1-RE)\n${a.out}\n$ grep -c '^\`\`\`system$|^\`\`\`user$' hw/results/train/prompt.md\nsystem=${pm.filter(l => l === '```system').length} user=${pm.filter(l => l === '```user').length}\n$ node unit/js_units.mjs <repo> PROMPT\n${r.out}`, hold: 5 });
  });
  tc('TC-AI-2', 'metrics.py on the PROBLEM §6 hand example', 'SCR', async ({ browser, rec }) => {
    const p = py('AI2');
    rec.check('json_valid_pct · total_exact_pct · items_exact_pct', [100.0, 80.0, 60.0], [p.j.json_valid_pct, p.j.total_exact_pct, p.j.items_exact_pct]);
    await card(rec, browser, 'SCR hw/app/ai/eval/metrics.py', 'python3 -I unit/py_units.py <repo> AI2', p.r);
  });
  tc('TC-AI-3', 'train unit tests · no CORD-v2 test split in code', 'SCR', async ({ browser, rec }) => {
    const a = run('python3 -m unittest discover -s hw/app/ai/train -p "test_*.py"');
    rec.check('(a) exit code', 0, a.code);
    const b = run('bash hw/test/e2e/checks.sh ai3');
    rec.check('(b) AI3-GREP no output · exit 1', ['', 1], [b.stdout.trim(), b.code]);
    await rec.card(browser, { heading: 'SCR', body: `$ python3 -m unittest discover -s hw/app/ai/train -p "test_*.py"\nexit ${a.code}\n${a.out.trim().split('\n').slice(-4).join('\n')}\n\n$ bash hw/test/e2e/checks.sh ai3   (AI3-GREP)\nexit ${b.code}\n${b.out || '(no output)'}`, hold: 5 });
  });
});

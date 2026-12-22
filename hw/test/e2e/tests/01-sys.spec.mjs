// RU-SYS · TEST-PLAN §4.10 · TC-SYS-1 judges the output of `bash hw/test/e2e/sys1-time.sh <repo> | tee /tmp/sys1.txt`
// (run from the shell before Playwright, exit code in /tmp/sys1.exit) · TC-SYS-2 · TC-SYS-3 run here
import fs from 'node:fs';
import path from 'node:path';
import { test, tc } from '../lib/tc.mjs';
import { sh, REPO, EVID } from '../lib/rr.mjs';

test.describe('RU-SYS', () => {
  tc('TC-SYS-1', 'clean clone · cp .env.example .env · up --build · health 200 ≤ 600 s', 'SYS', async ({ browser, rec }) => {
    const out = fs.existsSync('/tmp/sys1.txt') ? fs.readFileSync('/tmp/sys1.txt', 'utf8') : '';
    const exit = fs.existsSync('/tmp/sys1.exit') ? fs.readFileSync('/tmp/sys1.exit', 'utf8').trim() : 'missing';
    const proj = fs.existsSync('/tmp/rr-clean.project') ? fs.readFileSync('/tmp/rr-clean.project', 'utf8').trim() : null;
    fs.writeFileSync(path.join(EVID, 'logs', 'TC-SYS-1.log'), `${out}\n${exit}\n/tmp/rr-clean.project=${proj}\n`);
    const lines = out.trim().split('\n');
    const last = lines[lines.length - 1] || '', prev = lines[lines.length - 2] || '';
    const m = /^SYS1 project=(rr-sys1-[0-9a-f]{8}) up_rc=0 up_s=[0-9]+ total_s=([0-9]+) code=200 json_ok=1 dirty=0 foreign_lost=0$/.exec(prev);
    rec.check('exit code', 'exit=0', exit);
    rec.check('last line', 'SYS1 PASS', last);
    rec.check('line before last ~ SYS1 project=… up_rc=0 … code=200 json_ok=1 dirty=0 foreign_lost=0', 'match', prev, !!m);
    rec.check('project = /tmp/rr-clean.project', proj, m ? m[1] : null);
    rec.check('total_s ≤ 600', '≤ 600', m ? Number(m[2]) : null, !!m && Number(m[2]) <= 600);
    rec.check('no "SYS1 FAIL" line', 0, lines.filter(l => l.startsWith('SYS1 FAIL')).length);
    await rec.card(browser, { heading: `SYS bash hw/test/e2e/sys1-time.sh <repo> | tee /tmp/sys1.txt`, body: `${out}\n${exit}\n/tmp/rr-clean.project = ${proj}`, hold: 7 });
  });
  tc('TC-SYS-2', '5 services named per WEB-SPEC · all running', 'SYS', async ({ browser, rec }) => {
    const a = sh('docker compose config --services | sort'), b = sh("docker compose ps --format '{{.Service}} {{.State}}'");
    rec.check('config --services | sort', ['db', 'mock-ai-0', 'mock-ai-1', 'nginx', 'web'], a.stdout.trim().split('\n'));
    const st = Object.fromEntries(b.stdout.trim().split('\n').map(l => l.split(' ')));
    rec.check('ps: all 5 running', { db: 'running', 'mock-ai-0': 'running', 'mock-ai-1': 'running', nginx: 'running', web: 'running' }, st);
    await rec.card(browser, { heading: `SYS (project ${process.env.COMPOSE_PROJECT_NAME || '-'})`, body: `$ docker compose config --services | sort\n${a.out}\n$ docker compose ps --format '{{.Service}} {{.State}}'\n${b.out}` });
  });
  tc('TC-SYS-3', '.env.example mock values', 'SYS', async ({ browser, rec }) => {
    const r = sh("grep -E '^[A-Z_]+=' hw/app/.env.example", { cwd: REPO });
    const lines = r.stdout.split('\n');
    for (const want of ['AI_MODE=mock', 'ENABLE_TEST_API=1', 'TEST_KEY=hw-test-key', 'BUG_MODE=0', 'MOCK_DELAY_MS=200']) rec.check(`line ${want}`, true, lines.includes(want));
    const tag = lines.find(l => l.startsWith('STUDENT_TAG=')) || null;
    rec.check('STUDENT_TAG= ~ ^STUDENT_TAG=hw-12b-[a-z0-9]{6}$', 'match', tag, /^STUDENT_TAG=hw-12b-[a-z0-9]{6}$/.test(tag || ''));
    await rec.card(browser, { heading: 'SYS', body: `$ grep -E '^[A-Z_]+=' hw/app/.env.example\n${r.out}` });
  });
});

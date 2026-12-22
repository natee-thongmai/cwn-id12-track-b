// ReceiptRush e2e (B14) · TEST-PLAN §2: workers 1 · fullyParallel false · 1 RU = 1 test.describe (no describe.serial)
const round = process.env.RR_ROUND || 'round-dev';
export default {
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 900000,
  outputDir: `/tmp/rr-pw-out/${round}`,
  reporter: [['list'], ['json', { outputFile: `../evidence/${round}/playwright-report.json` }]],
  use: {
    baseURL: process.env.RR_BASE || 'http://127.0.0.1:3430',
    viewport: { width: 960, height: 720 },
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    acceptDownloads: true,
    trace: 'off', video: 'off', screenshot: 'off',
  },
};

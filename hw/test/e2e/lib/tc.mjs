// tc(id, title, level, fn): one Playwright test per Test Case · soft checks are collected by Rec and judged at the end,
// so every TC writes its results JSON + frames even when a check fails (TEST-PLAN §2.3: a failed TC must not stop the RU)
import { test, expect } from '@playwright/test';
import { Rec, api } from './rr.mjs';
export { test, expect };
export function tc(id, title, level, fn) {
  test(`${id} ${title}`, async ({ page, browser }) => {
    const rec = new Rec(id, title, level);
    try { await fn({ page, browser, rec }); }
    catch (e) { rec.check('no exception in test script', 'none', e.message.split('\n')[0].slice(0, 300), false); }
    await rec.finish(browser);
    expect(rec.failed(), rec.failed().join('\n')).toEqual([]);
  });
}
// log the page in as `user` with a cookie from POST /api/login (cookie stays in memory only, no storage state file)
export async function as(page, user) {
  const ctx = await api(user);
  const { cookies } = await ctx.storageState();
  await page.context().clearCookies();
  await page.context().addCookies(cookies);
  await ctx.dispose();
}

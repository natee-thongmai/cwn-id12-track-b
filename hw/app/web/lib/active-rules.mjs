import * as base from './rules.mjs';
let overrides = {};
if (process.env.BUG_MODE === '1') {
  try { ({BUG_OVERRIDES: overrides} = await import('./bug-rules.mjs')); }
  catch (error) { console.error('BUG_MODE requires lib/bug-rules.mjs:', error.message); }
}
export const rules = {...base, ...overrides};
rules.decideStatus = a => a == null ? 'ERROR' : rules.g7Pick([rules.r1(a), rules.r2(a), rules.r3(a), rules.r4(a)]);

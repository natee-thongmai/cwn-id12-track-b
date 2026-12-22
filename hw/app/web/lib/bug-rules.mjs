// Deliberate boundary defects enabled only by BUG_MODE.
export const BUG_OVERRIDES = {
  r2: a => a.total != null && Math.abs(a.sum_items-a.total)*100 >= a.total ? 'WARN' : null,
  r4: a => a.total == null || a.total <= 1 ? 'INVALID' : null,
  g3Urgent: (n, urgent) => urgent && n >= 5 ? {ok:false,code:'G3_URGENT_LIMIT'} : {ok:true,code:null},
};

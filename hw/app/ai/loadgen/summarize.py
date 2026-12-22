#!/usr/bin/env python3
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path
from loadgen import seconds

def read_rows(path):
    p = Path(path)
    return [json.loads(x) for x in p.read_text(encoding='utf-8').splitlines() if x.strip()] if p.exists() else []

def percentile(values, q):
    return sorted(values)[math.ceil(q * len(values))-1] if values else None

def failed(r):
    return bool(r.get('error')) or r.get('status') != 200 or r.get('stream_broken') or (r.get('completion_tokens') or 0) < 2 or not r.get('t_first')

def level_summary(rows):
    if not rows: raise ValueError('empty level')
    n, run = rows[0]['n'], rows[0]['run']
    selected = [r for r in rows if 10 <= seconds(r['t_start'])-seconds(r['level_start']) < 70]
    ok = [r for r in selected if not failed(r)]
    ttft = [(seconds(r['t_first'])-seconds(r['t_start']))*1000 for r in ok]
    speed = [(r['completion_tokens']-1)/max(seconds(r['t_end'])-seconds(r['t_first']), .001) for r in ok]
    p95, p5 = percentile(ttft,.95), percentile(speed,.05)
    errors = len(selected)-len(ok)
    rate = 100*errors/len(selected) if selected else 100.0
    return dict(n=n,run=run,requests=len(selected),errors=errors,error_rate_pct=rate,throughput_rps=len(ok)/60,ttft_p95_ms=p95,speed_p5_tps=p5,tokens_per_s=sum(r['completion_tokens'] for r in ok)/60,**{'pass':bool(selected and p95 is not None and p95<=2000 and p5>=15 and rate<1)})

def failover_summary(rows, timeline):
    if not timeline: return None
    t0 = seconds(timeline['t0_utc']); stop = seconds(timeline['stop_utc'])
    counts = {'n_users':timeline['n_users']}
    for name in ('0_30','30_40','40_90'):
        counts['errors_'+name] = 0; counts['stream_broken_'+name] = 0
    for r in rows:
        if r['config'] != 'failover' or r['level_start'] != timeline['t0_utc']: continue
        start, end = seconds(r['t_start']), seconds(r['t_end'])
        elapsed = start-t0
        if not 0 <= elapsed < 90: continue
        name = '30_40' if start < stop <= end else ('0_30' if elapsed < 30 else '30_40' if elapsed < 40 else '40_90')
        counts['errors_'+name] += int(failed(r)); counts['stream_broken_'+name] += int(bool(r.get('stream_broken')))
    counts['pass'] = counts['errors_40_90'] == 0
    return counts

def summary(rows, timeline=None):
    result = {'slo':{'ttft_p95_ms':2000,'speed_p5_tps':15.0,'error_rate_pct_lt':1}}
    for config in ('c1','c2','c3'):
        groups = defaultdict(list)
        for r in rows:
            if r['config']==config: groups[(r['n'],r['run'])].append(r)
        levels = [level_summary(groups[k]) for k in sorted(groups)]
        first = [l for l in levels if l['run']==min(k[1] for k in groups if k[0]==l['n'])]
        result[config] = {'capacity':max((l['n'] for l in first if l['pass']),default=0),'levels':levels}
    result['failover'] = failover_summary(rows,timeline)
    return result

def atomic_json(path, value):
    p = Path(path); p.parent.mkdir(parents=True,exist_ok=True)
    tmp = p.with_name(p.name+'.tmp'); tmp.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8'); tmp.replace(p)

def main():
    p=argparse.ArgumentParser(); p.add_argument('--raw',default='/root/hw/results/serving/loadgen_raw.jsonl'); p.add_argument('--timeline',default='/root/hw/results/serving/failover_timeline.json'); p.add_argument('--output',default='/root/hw/results/serving/summary.json'); a=p.parse_args()
    timeline=json.loads(Path(a.timeline).read_text()) if Path(a.timeline).exists() else None
    atomic_json(a.output,summary(read_rows(a.raw),timeline))
if __name__=='__main__': main()

#!/usr/bin/env python3
"""Local evidence checks; missing evidence is reported, never treated as a pass."""
import argparse
from collections import Counter
import csv
import hashlib
import json
from pathlib import Path
import re
import sys
from loadgen import seconds
from summarize import read_rows, summary

def main():
    p=argparse.ArgumentParser(); p.add_argument('--root',default=str(Path(__file__).resolve().parents[4])); p.add_argument('--live',help='path to evidence/live checkout'); a=p.parse_args()
    root=Path(a.root); hw=root/'hw'; serving=hw/'results/serving'; quality=hw/'results/quality'; live=Path(a.live) if a.live else hw/'evidence/live'
    results={}
    def check(name, fn):
        try:
            issues=fn(); results[name]={'pass':not issues,'issues':issues}
        except Exception as e: results[name]={'pass':False,'issues':[f'{type(e).__name__}: {e}']}
    def access():
        rows=[]
        for line in (serving/'nginx_access.log').read_text().splitlines():
            parts=line.split('|')
            if len(parts)<9: raise ValueError('bad nginx access line')
            rows.append(parts)
        return rows
    def k7():
        logs=access(); byid={r[0]:r for r in logs}; counts=Counter(r[0] for r in logs); issues=[]
        records=read_rows(serving/'loadgen_raw.jsonl')+read_rows(quality/'predictions.jsonl')+read_rows(quality/'baseline_predictions.jsonl')
        if not records: return ['no request records']
        for r in records:
            rid=r.get('request_id'); log=byid.get(rid)
            if not rid or not log or counts[rid]!=1: issues.append('missing or non-unique request ID'); continue
            if (r.get('x_upstream') or '')!=log[2]: issues.append('upstream mismatch')
            end=r.get('t_end') or r.get('t_recv')
            if not end or abs(seconds(end)-float(log[1]))>2: issues.append('request end time mismatch')
        return issues
    def k8():
        logs=access(); issues=[]
        for row in logs:
            for addr in row[2].split(','):
                if addr.strip() not in ('127.0.0.1:8001','127.0.0.1:8002'): issues.append('invalid upstream')
        raw=read_rows(serving/'loadgen_raw.jsonl')
        for group in ([r for r in raw if r.get('config')=='c3'], read_rows(quality/'predictions.jsonl')+read_rows(quality/'baseline_predictions.jsonl')):
            hits=Counter((r.get('x_upstream') or '').split(',')[-1].strip() for r in group if r.get('x_upstream'))
            if not hits or any(hits[f'127.0.0.1:{port}']/sum(hits.values())<.2 for port in (8001,8002)): issues.append('GPU group share below 20% or missing')
        return issues
    def k9():
        with (quality/'manifest.csv').open(newline='') as f: ids={r['id'] for r in csv.DictReader(f)}
        sys.path.insert(0,str(hw/'app/ai/eval'))
        from rules import parse_model_text
        issues=[]
        for name in ('predictions.jsonl','baseline_predictions.jsonl'):
            rows=read_rows(quality/name)
            if len(rows)!=len(ids) or {r.get('id') for r in rows}!=ids: issues.append(name+': IDs mismatch')
            conf=[]; probs=[]
            for r in rows:
                raw=r['raw']; calculated=parse_model_text(raw['text'],raw['logprobs'],raw['completion_tokens'])
                if calculated!=r.get('answer'): issues.append(name+': raw/answer mismatch')
                if calculated: conf.append(calculated.get('conf_pct'))
                probs.extend(x.get('logprob') for x in raw['logprobs'])
            if len(set(conf))<2 or len(set(probs))<2: issues.append(name+': confidence/logprobs missing or constant')
        return issues
    def k10():
        rows=read_rows(serving/'loadgen_raw.jsonl'); timeline=json.loads((serving/'failover_timeline.json').read_text()); expected=summary(rows,timeline); actual=json.loads((serving/'summary.json').read_text()); issues=[]
        def compare(x,y,path='summary'):
            if isinstance(x,dict):
                if not isinstance(y,dict): issues.append(path+' missing'); return
                for k,v in x.items(): compare(v,y.get(k),path+'.'+k)
            elif isinstance(x,list):
                if not isinstance(y,list) or len(x)!=len(y): issues.append(path+' length mismatch'); return
                for i,v in enumerate(x): compare(v,y[i],path+f'[{i}]')
            elif isinstance(x,(int,float)) and not isinstance(x,bool) and isinstance(y,(int,float)):
                exact=path.endswith(('.capacity','.errors')) or '.errors_' in path or '.stream_broken_' in path or path.endswith(('.n','.run','.requests'))
                if abs(x-y)>(0 if exact else abs(x)*.01+1e-9): issues.append(path+' mismatch')
            elif x!=y: issues.append(path+' mismatch')
        compare(expected,actual); return issues
    def k11():
        t=json.loads((serving/'failover_timeline.json').read_text()); issues=[]
        if abs(seconds(t['stop_utc'])-seconds(t['t0_utc'])-30)>2: issues.append('stop time outside tolerance')
        if t.get('restart_utc') and seconds(t['restart_utc'])-seconds(t['t0_utc'])<90: issues.append('restarted too early')
        if '127.0.0.1:8002' not in t.get('stopped_upstreams',[]): issues.append('wrong upstream')
        if '8002' not in (serving/'nginx_error.log').read_text(): issues.append('no 8002 error log event')
        if not (live/'heartbeat.jsonl').exists(): issues.append('heartbeat missing; verify GPU memory drop manually')
        else: issues.append('verify GPU memory drop and nginx error event timestamps manually')
        return issues
    def k12():
        cost=(hw/'results/cost.md').read_text(); billing=list(csv.DictReader((live/'vast_billing.csv').open(newline='')))
        if not cost or not billing or not (live/'instances_empty.txt').exists(): return ['cost or deletion evidence missing']
        return ['verify instance billing total and deletion timestamp manually']
    def k15():
        hb=(live/'heartbeat.jsonl').read_text(); frames=sorted((live/'timelapse/frames').glob('*.jpg')); issues=[]
        if not frames: return ['timelapse frames missing']
        for frame in frames:
            if hashlib.sha256(frame.read_bytes()).hexdigest() not in hb: issues.append(frame.name+': hash absent')
        issues.append('verify frame timestamps, phase, displayed loss and GPU utilization manually')
        return issues
    def structure():
        required=['README.md','submission.json','hw/PROMPTS.md','hw/DELIVERY.md','hw/docs','hw/plan','hw/agent-team','hw/app/docker-compose.yml','hw/app/.env.example','hw/app/web','hw/app/nginx','hw/app/mock-ai','hw/app/dashboard','hw/app/ai/train','hw/app/ai/eval','hw/app/ai/serve','hw/app/ai/loadgen','hw/results','hw/evidence/gif','hw/test']
        return [x+' missing' for x in required if not (root/x).exists()]
    def sizes():
        issues=[]; evidence=hw/'evidence'; files=[p for p in evidence.rglob('*') if p.is_file()] if evidence.exists() else []
        if live.exists() and live!=evidence/'live': files += [p for p in live.rglob('*') if p.is_file()]
        for f in files:
            limit=150000 if f.suffix.lower()=='.jpg' and 'frames' in f.parts else 10000000 if f.suffix.lower()=='.mp4' else 3000000 if f.suffix.lower()=='.gif' else 25000000
            if f.stat().st_size>limit: issues.append(str(f)+': size limit exceeded')
        if sum(f.stat().st_size for f in files)>200000000: issues.append('evidence total exceeds 200 MB')
        return issues
    for name,fn in [('K7',k7),('K8',k8),('K9',k9),('K10',k10),('K11',k11),('K12',k12),('K15',k15),('structure',structure),('sizes',sizes)]: check(name,fn)
    print(json.dumps(results,ensure_ascii=False,indent=2)); return 0 if all(v['pass'] for v in results.values()) else 1
if __name__=='__main__': sys.exit(main())

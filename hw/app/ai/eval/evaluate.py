#!/usr/bin/env python3
"""Evaluate validation and hidden images once through local NGINX.

Example: NONCE=... STUDENT_TAG=... python evaluate.py --hidden-dir /root/hidden_eval
Requires train/prepare.py output in --data-dir. Never logs image bytes or nonce.
Interrupted in-flight requests are recorded as errors, never retried; inspect the
result before relying on a resumed run. Run in the recorded eval phase on the rental.
"""
import argparse, base64, concurrent.futures, csv, hashlib, json, os, pathlib, re, socket, sys, tempfile, threading
from datetime import datetime, timezone
from urllib import request, error, parse
from rules import answer_from_raw, select_total_logprobs, sse_collect, is_truncated, truth_from_cord

URL='http://127.0.0.1:8080/v1/chat/completions'
LOCK=threading.Lock()
def now(): return datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00','Z')
def atomic(path, value):
    path.parent.mkdir(parents=True,exist_ok=True)
    fd, tmp=tempfile.mkstemp(prefix=path.name+'.',suffix='.tmp',dir=path.parent)
    try:
        with os.fdopen(fd,'w',encoding='utf-8') as f:
            f.write(value); f.flush(); os.fsync(f.fileno())
        os.replace(tmp,path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)
def read_rows(p):
    return [json.loads(x) for x in p.read_text().splitlines() if x.strip()] if p.exists() else []
def prompt(path):
    s=path.read_text(encoding='utf-8'); blocks=[]
    for role in ('system','user'):
        m=re.search(r'```'+role+r'\s*\n(.*?)\n```',s,re.S)
        if not m: raise ValueError('Missing prompt block: '+role)
        blocks.append(m.group(1))
    return blocks

def call(item,model,tag,prompts):
    rec={'tag':tag,'id':item['id'],'model':model,'request_id':None,'x_upstream':None,'t_send':now(),'t_recv':None,'status':0,'raw':{'text':'','logprobs':[],'completion_tokens':0},'answer':None,'error':None}
    if 'truth' in item: rec['truth']=item['truth']
    try:
        data=item['path'].read_bytes(); mime='image/png' if data.startswith(b'\x89PNG') else 'image/jpeg'
        image='data:'+mime+';base64,'+base64.b64encode(data).decode('ascii')
        body={'model':model,'messages':[{'role':'system','content':prompts[0]},{'role':'user','content':[{'type':'image_url','image_url':{'url':image}},{'type':'text','text':prompts[1]}]}], 'temperature':0,'max_tokens':512,'stream':True,'stream_options':{'include_usage':True},'logprobs':True,'top_logprobs':1}
        headers={'Content-Type':'application/json','Accept':'text/event-stream','X-Attempt':'1','X-Item-Name':parse.quote(item['path'].name,safe="~()*!.'-")}
        if os.environ.get('AI_API_KEY'): headers['Authorization']='Bearer '+os.environ['AI_API_KEY']
        req=request.Request(URL,data=json.dumps(body).encode(),headers=headers,method='POST')
        try: resp=request.urlopen(req,timeout=60)
        except error.HTTPError as e: resp=e
        with resp:
            rec['status']=resp.status; rec['request_id']=resp.headers.get('X-Request-Id'); rec['x_upstream']=resp.headers.get('X-Upstream')
            if resp.status!=200: rec['error']='http_'+str(resp.status)
            else:
                payloads=[]
                for b in resp:
                    line=b.decode('utf-8').rstrip('\r\n')
                    if line.startswith('data:'):
                        payloads.append(line[5:].lstrip())
                        if payloads[-1]=='[DONE]': break
                result=sse_collect(payloads)
                if not result['done']: rec['error']=f"stream_broken: {len(result['tokens'])} tokens"
                else:
                    raw={'text':result['text'],'logprobs':select_total_logprobs(result['text'],result['tokens']),'completion_tokens':result['completion_tokens']}
                    rec['raw']=raw; rec['answer']=answer_from_raw(raw)
                    if is_truncated(result['completion_tokens'],result['finish_reason']): rec['error']='truncated'; rec['answer']=None
                    elif rec['answer'] is None: rec['error']='bad_json'
    except (TimeoutError,socket.timeout): rec['error']='timeout'
    except Exception as exc: rec['error']='connect: '+type(exc).__name__
    rec['t_recv']=now(); return rec

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--hidden-dir',type=pathlib.Path,required=True); ap.add_argument('--data-dir',type=pathlib.Path,default=pathlib.Path(os.environ.get('HW_DATA','/root/hw/data/cord-v2')))
    ap.add_argument('--results-dir',type=pathlib.Path,default=pathlib.Path('/root/hw/results')); ap.add_argument('--prompt',type=pathlib.Path,default=pathlib.Path(os.environ.get('PROMPT_FILE','/root/hw/results/train/prompt.md')))
    a=ap.parse_args(); nonce=os.environ.get('NONCE'); tag=os.environ.get('STUDENT_TAG')
    if not nonce or not tag: ap.error('Set NONCE and STUDENT_TAG in environment')
    prompts=prompt(a.prompt)
    with (a.hidden_dir/'manifest.csv').open(newline='',encoding='utf-8-sig') as f: manifest=list(csv.DictReader(f))
    manifest_copy=a.results_dir/'quality/manifest.csv'
    manifest_text=(a.hidden_dir/'manifest.csv').read_text(encoding='utf-8-sig')
    if manifest_copy.exists() and manifest_copy.read_text(encoding='utf-8-sig') != manifest_text: raise ValueError('Existing manifest differs')
    if not manifest_copy.exists(): atomic(manifest_copy,manifest_text)
    ids=[r['id'] for r in manifest]
    if len(set(ids))!=len(ids) or any(not x or pathlib.PurePath(x).name!=x for x in ids): raise ValueError('Invalid manifest IDs')
    # Locate by filename only; image bytes are read solely when constructing the request.
    files={p.name:p for p in a.hidden_dir.iterdir() if p.is_file() and p.name!='manifest.csv'}
    hidden=[]
    for ident in sorted(ids,key=lambda x:hashlib.sha256((nonce+':'+x).encode()).hexdigest()):
        matches=[p for name,p in files.items() if name==ident or pathlib.Path(name).stem==ident]
        if len(matches)!=1: raise ValueError('Manifest ID must match one input filename')
        hidden.append({'id':ident,'path':matches[0]})
    val=[]
    for r in read_rows(a.data_dir/'val.jsonl'): val.append({'id':r['id'],'path':a.data_dir/r['image'],'truth':truth_from_cord(r['ground_truth'])})
    if not val: raise ValueError('Empty validation data')
    stages=[('baseline',val,a.results_dir/'train/val_predictions.jsonl'),('trained',val,a.results_dir/'train/val_predictions.jsonl'),('baseline',hidden,a.results_dir/'quality/baseline_predictions.jsonl'),('trained',hidden,a.results_dir/'quality/predictions.jsonl')]
    statepath=a.results_dir/'quality/eval-progress.json'; state=json.loads(statepath.read_text()) if statepath.exists() else {}
    fingerprint=hashlib.sha256(json.dumps({'ids':ids,'order':[x['id'] for x in hidden],'val':[x['id'] for x in val],'prompt':prompts,'tag':tag},sort_keys=True).encode()).hexdigest()
    if state and state.get('fingerprint')!=fingerprint: raise ValueError('Progress belongs to a different evaluation')
    state.setdefault('fingerprint',fingerprint); state.setdefault('started',{})
    def save(): atomic(statepath,json.dumps(state,ensure_ascii=False))
    for model,items,out in stages:
        rows=read_rows(out); existing={(x['model'],x['id']) for x in rows}
        if len(existing)!=len(rows): raise ValueError('Duplicate prediction')
        def finish(rec):
            with LOCK:
                rows.append(rec); atomic(out,''.join(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n' for x in rows)); state['started'].pop(str(out)+'|'+model+'|'+rec['id'],None); save()
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            futures=[]
            for item in items:
                if (model,item['id']) in existing: continue
                key=str(out)+'|'+model+'|'+item['id']
                if key in state['started']:
                    t=state['started'][key]; rec={'tag':tag,'id':item['id'],'model':model,'request_id':None,'x_upstream':None,'t_send':t,'t_recv':now(),'status':0,'raw':{'text':'','logprobs':[],'completion_tokens':0},'answer':None,'error':'connect: interrupted_after_dispatch'}
                    if 'truth' in item: rec['truth']=item['truth']
                    finish(rec); continue
                # Limit queued tasks to four; mark each before submitting to avoid replay.
                if len(futures)>=4: finish(futures.pop(0).result())
                state['started'][key]=now(); save(); futures.append(pool.submit(call,item,model,tag,prompts))
            for future in futures: finish(future.result())
if __name__=='__main__': main()

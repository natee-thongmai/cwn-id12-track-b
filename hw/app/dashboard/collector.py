#!/usr/bin/env python3
"""Run on rented host; expose only over an SSH tunnel bound to loopback."""
import csv,json,os,pathlib,subprocess
from http.server import BaseHTTPRequestHandler,HTTPServer
ROOT=pathlib.Path(os.environ.get('HW_ROOT',str(pathlib.Path.home()/'hw')))
EVIDENCE=pathlib.Path(os.environ.get('EVIDENCE_ROOT',str(pathlib.Path.home()/'evidence')))
def text(p):
 try:return p.read_text().strip()
 except OSError:return ''
def rows(p):
 try:
  with p.open() as f:return list(csv.DictReader(f))
 except OSError:return []
def series():
 out={'train_loss':[],'val_loss':[],'val_metric':[]}
 for filename in ('train-log.csv','val-log.csv'):
  for i,r in enumerate(rows(ROOT/'results/train'/filename)):
   for key,aliases in [('train_loss',('train_loss',)),('val_loss',('val_loss',)),('val_metric',('val_metric',))]:
    for k in aliases:
     if r.get(k):
      try:out[key].append({'x':float(r.get('step') or r.get('epoch') or i),'y':float(r[k])})
      except ValueError:pass
      break
 return out
def data():
 try:
  raw=subprocess.check_output(['nvidia-smi','--query-gpu=name,utilization.gpu,memory.used,memory.total','--format=csv,noheader,nounits'],text=True,timeout=4)
  gpus=[dict(zip(('name','util','memory_used_mb','memory_total_mb'),map(str.strip,line.split(',')))) for line in raw.splitlines()]
 except (OSError,subprocess.SubprocessError):gpus=[]
 try:commit=subprocess.check_output(['git','-C',str(EVIDENCE),'rev-parse','--short','HEAD'],text=True,timeout=4,stderr=subprocess.DEVNULL).strip()
 except (OSError,subprocess.SubprocessError):commit=''
 counts={};errors=0;done=0
 for name in ('baseline_predictions.jsonl','predictions.jsonl'):
  counts[name]={}
  try:
   with (ROOT/'results/quality'/name).open() as f:
    for line in f:
     try:r=json.loads(line)
     except ValueError:continue
     upstream=r.get('x_upstream') or 'unknown';counts[name][upstream]=counts[name].get(upstream,0)+1
     done+=1;errors+=bool(r.get('error'))
  except OSError:pass
 return {'gpus':gpus,'series':series(),'phase':text(ROOT/'PHASE'),'commit':commit,'eval':{'done':done,'total':int(os.environ.get('EVAL_TOTAL','0')),'errors':errors,'baseline_upstreams':counts['baseline_predictions.jsonl'],'prediction_upstreams':counts['predictions.jsonl']}}
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  b=json.dumps(data()).encode();self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Access-Control-Allow-Origin','*');self.end_headers();self.wfile.write(b)
 def log_message(self,*args):pass
if __name__=='__main__':HTTPServer(('127.0.0.1',int(os.environ.get('COLLECTOR_PORT','8765'))),Handler).serve_forever()

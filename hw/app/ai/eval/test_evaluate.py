import csv, json, os, pathlib, subprocess, sys, tempfile, threading, unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import evaluate
class Mock(BaseHTTPRequestHandler):
    calls=[]
    def log_message(self,*args): pass
    def do_POST(self):
        req=json.loads(self.rfile.read(int(self.headers['Content-Length']))); self.calls.append((req['model'],self.headers['X-Item-Name']))
        assert req['stream'] and req['temperature']==0 and req['max_tokens']==512
        text='{"items":[{"price":"10"}],"total":"10"}'
        chunks=[{'choices':[{'delta':{'content':text},'logprobs':{'content':[{'token':text,'logprob':-0.1,'bytes':list(text.encode())}]},'finish_reason':'stop'}]}, {'choices':[],'usage':{'completion_tokens':1}}]
        self.send_response(200); self.send_header('X-Request-Id','abc'); self.send_header('X-Upstream','127.0.0.1:8001'); self.end_headers()
        for c in chunks: self.wfile.write(('data: '+json.dumps(c)+'\n\n').encode())
        self.wfile.write(b'data: [DONE]\n\n')
class EvalTest(unittest.TestCase):
    def test_end_to_end_resume(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=pathlib.Path(tmp); hidden=d/'hidden'; data=d/'data'; hidden.mkdir(); data.mkdir(); results=d/'results'
            (hidden/'a.png').write_bytes(b'\x89PNGsynthetic'); (hidden/'manifest.csv').write_text('id,sha256\na,x\n'); (data/'v.png').write_bytes(b'synthetic')
            gt=json.dumps({'gt_parse':{'menu':[{'price':'10'}],'total':{'total_price':'10'}}})
            (data/'val.jsonl').write_text(json.dumps({'id':'val_000','image':'v.png','ground_truth':gt})+'\n')
            prompt=d/'prompt.md'; prompt.write_text('```system\nsys\n```\n```user\nusr\n```\n')
            server=ThreadingHTTPServer(('127.0.0.1',0),Mock); threading.Thread(target=server.serve_forever,daemon=True).start()
            old=evaluate.URL; evaluate.URL=f'http://127.0.0.1:{server.server_port}/v1/chat/completions'; Mock.calls=[]
            args=['evaluate.py','--hidden-dir',str(hidden),'--data-dir',str(data),'--results-dir',str(results),'--prompt',str(prompt)]
            env={'NONCE':'synthetic','STUDENT_TAG':'test'}; oldargs=sys.argv[:]; oldenv={k:os.environ.get(k) for k in env}
            try:
                os.environ.update(env); sys.argv=args; evaluate.main(); evaluate.main()
                self.assertEqual(len(Mock.calls),4); self.assertEqual([x[0] for x in Mock.calls],['baseline','trained','baseline','trained'])
                rows=evaluate.read_rows(results/'train/val_predictions.jsonl'); self.assertEqual(len(rows),2); self.assertEqual(rows[0]['answer']['total'],10)
                self.assertEqual(len(evaluate.read_rows(results/'quality/predictions.jsonl')),1)
                subprocess.run([sys.executable,str(pathlib.Path(evaluate.__file__).with_name('compare.py')),'--results-dir',str(results)],check=True)
                self.assertIn('100.0', (results/'train/COMPARE.md').read_text())
            finally:
                sys.argv=oldargs; evaluate.URL=old; server.shutdown(); server.server_close()
                for k,v in oldenv.items():
                    if v is None: os.environ.pop(k,None)
                    else: os.environ[k]=v

class MetricExample(unittest.TestCase):
    def test_five_receipts(self):
        from metrics import json_valid_pct, total_exact_pct, items_exact_pct
        def row(t,i,s): return {'total':t,'n_items':i,'sum_items':s}
        truth=[row(60000,2,60000),row(45500,3,45500),row(120000,4,120000),row(33000,1,30000),row(78000,5,78000)]
        answers=[truth[0],truth[1],row(120000,3,95000),row(30000,1,30000),row(78000,5,71000)]
        self.assertEqual([f(answers,truth) for f in (json_valid_pct,total_exact_pct,items_exact_pct)],[100.0,80.0,60.0])

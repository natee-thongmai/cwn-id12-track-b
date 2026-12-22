import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import threading
import unittest
from loadgen import request, sse_collect, seconds
from summarize import level_summary, failover_summary, percentile

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        length=int(self.headers['Content-Length']); self.server.received=json.loads(self.rfile.read(length))
        self.send_response(200); self.send_header('Content-Type','text/event-stream'); self.send_header('X-Request-Id','a'*32); self.send_header('X-Upstream','127.0.0.1:8001'); self.end_headers()
        events=[{'choices':[{'delta':{'role':'assistant','content':''}}]}, {'choices':[{'delta':{'content':'{'},'logprobs':{'content':[{'token':'{','logprob':-.1}]}}]}, {'choices':[{'delta':{'content':'}'},'logprobs':{'content':[{'token':'}','logprob':-.1}]}}]}, {'choices':[],'usage':{'completion_tokens':2}}]
        for e in events: self.wfile.write(('data: '+json.dumps(e)+'\n\n').encode()); self.wfile.flush()
        if self.path != '/broken': self.wfile.write(b'data: [DONE]\n\n'); self.wfile.flush()

class Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),Handler); cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True); cls.thread.start()
    @classmethod
    def tearDownClass(cls): cls.server.shutdown(); cls.server.server_close(); cls.thread.join()
    def test_real_stream(self):
        url='http://127.0.0.1:%d/'%self.server.server_port
        row=request(url,None,{'stream':True,'stream_options':{'include_usage':True},'temperature':0,'max_tokens':512},{})
        self.assertIsNone(row['error']); self.assertEqual(row['completion_tokens'],2); self.assertFalse(row['stream_broken']); self.assertIsNotNone(row['t_first']); self.assertEqual(row['request_id'],'a'*32)
        row=request(url+'broken',None,{},{}); self.assertTrue(row['stream_broken']); self.assertIsNotNone(row['error']); self.assertEqual(row['completion_tokens'],2)
    def test_collect(self):
        items=[json.dumps({'choices':[{'delta':{'content':''}}]}),json.dumps({'choices':[{'delta':{'content':'hi'},'logprobs':{'content':[{'token':'hi','logprob':-1}]}}]}),'[DONE]']
        got=sse_collect(items); self.assertEqual(got['first_content_index'],1); self.assertEqual(got['completion_tokens'],1); self.assertTrue(got['done'])
    def test_math(self):
        self.assertEqual(percentile(list(range(1,21)),.95),19); self.assertEqual(percentile(list(range(1,21)),.05),1)
        r={'n':1,'run':1,'level_start':'2026-01-01T00:00:00.000Z','t_start':'2026-01-01T00:00:10.000Z','t_first':'2026-01-01T00:00:10.500Z','t_end':'2026-01-01T00:00:11.000Z','completion_tokens':11,'status':200,'error':None,'stream_broken':False}
        s=level_summary([r]); self.assertEqual(s['ttft_p95_ms'],500); self.assertEqual(s['speed_p5_tps'],20); self.assertTrue(s['pass'])
        timeline={'t0_utc':r['level_start'],'stop_utc':'2026-01-01T00:00:30.000Z','n_users':1}; r.update(config='failover',t_start='2026-01-01T00:00:29.000Z',t_end='2026-01-01T00:00:31.000Z',error='broken',stream_broken=True)
        s=failover_summary([r],timeline); self.assertEqual(s['errors_30_40'],1); self.assertEqual(s['stream_broken_30_40'],1)

if __name__=='__main__': unittest.main()

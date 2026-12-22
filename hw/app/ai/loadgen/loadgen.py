#!/usr/bin/env python3
"""Closed-loop streaming benchmark. Run on the serving host, through NGINX."""
import argparse
import base64
import csv
import datetime as dt
import hashlib
import http.client
import json
import mimetypes
import os
from pathlib import Path
import re
import threading
import time
from urllib.parse import urlsplit

LEVELS = (1, 2, 4, 8, 16, 32, 64, 128, 256, 512)
UTC = dt.timezone.utc

def stamp(t=None):
    return dt.datetime.fromtimestamp(time.time() if t is None else t, UTC).isoformat(timespec='milliseconds').replace('+00:00', 'Z')

def seconds(s):
    return dt.datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()

def sse_collect(payloads):
    text, tokens, finish, usage, done, first = '', [], None, None, False, None
    for index, payload in enumerate(payloads):
        if payload == '[DONE]':
            done = True
            break
        data = json.loads(payload)
        if data.get('usage') and data['usage'].get('completion_tokens') is not None:
            usage = data['usage']['completion_tokens']
        for choice in data.get('choices', []):
            delta = choice.get('delta') or {}
            content = delta.get('content') or ''
            if content and first is None:
                first = index
            text += content
            tokens.extend((choice.get('logprobs') or {}).get('content') or [])
            if choice.get('finish_reason') is not None:
                finish = choice['finish_reason']
    return dict(text=text, tokens=tokens, finish_reason=finish, completion_tokens=usage if usage is not None else len(tokens), done=done, first_content_index=first)

def inputs(manifest, directory, nonce, prompt):
    with open(manifest, newline='', encoding='utf-8') as f:
        rows = list(csv.DictReader(f))
    if not rows or any(not r.get('id') for r in rows):
        raise ValueError('manifest must contain IDs')
    ids = [r['id'] for r in rows]
    if len(set(ids)) != len(ids):
        raise ValueError('duplicate manifest IDs')
    ids.sort(key=lambda i: hashlib.sha256(f'{nonce}:{i}'.encode()).hexdigest())
    text = Path(prompt).read_text(encoding='utf-8')
    blocks = {k: v.strip() for k, v in re.findall(r'```(system|user)\s*\n(.*?)```', text, re.S)}
    if set(blocks) != {'system', 'user'}:
        raise ValueError('prompt must contain system and user fenced blocks')
    payloads = {}
    for item in ids:
        matches = [p for p in Path(directory).iterdir() if p.is_file() and (p.name == item or p.stem == item)]
        if len(matches) != 1:
            raise ValueError(f'expected one image for ID {item}')
        p = matches[0]
        mime = mimetypes.guess_type(p.name)[0] or 'image/jpeg'
        image = 'data:' + mime + ';base64,' + base64.b64encode(p.read_bytes()).decode('ascii')
        payloads[item] = {'model': 'trained', 'messages': [{'role':'system','content':blocks['system']}, {'role':'user','content':[{'type':'text','text':blocks['user']}, {'type':'image_url','image_url':{'url':image}}]}], 'stream':True, 'stream_options':{'include_usage':True}, 'temperature':0, 'max_tokens':512, 'logprobs':True, 'top_logprobs':1}
    return ids, payloads

def request(url, key, payload, fields):
    start = time.time(); deadline = time.monotonic() + 60
    row = dict(fields, t_start=stamp(start), t_first=None, t_end=None, status=0, request_id=None, x_upstream=None, error=None, completion_tokens=0, stream_broken=False)
    started = done = False
    conn = None
    try:
        u = urlsplit(url)
        conn = (http.client.HTTPSConnection if u.scheme == 'https' else http.client.HTTPConnection)(u.hostname, u.port, timeout=60)
        headers = {'Content-Type':'application/json', 'Accept':'text/event-stream'}
        if key: headers['Authorization'] = 'Bearer ' + key
        conn.request('POST', u.path or '/v1/chat/completions', json.dumps(payload).encode(), headers)
        response = conn.getresponse()
        row.update(status=response.status, request_id=response.getheader('X-Request-Id'), x_upstream=response.getheader('X-Upstream'))
        if response.status != 200: raise RuntimeError('HTTP ' + str(response.status))
        started = True
        token_count = 0
        usage_count = None
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0: raise TimeoutError('request deadline exceeded')
            if conn.sock: conn.sock.settimeout(remaining)
            line = response.readline()
            if not line: break
            line = line.decode('utf-8').strip()
            if not line.startswith('data:'): continue
            data = line[5:].strip()
            if data == '[DONE]': done = True; break
            obj = json.loads(data)
            if row['t_first'] is None and any((c.get('delta') or {}).get('content') for c in obj.get('choices', [])):
                row['t_first'] = stamp()
            token_count += sum(len((c.get('logprobs') or {}).get('content') or []) for c in obj.get('choices', []))
            if obj.get('usage') and obj['usage'].get('completion_tokens') is not None:
                usage_count = obj['usage']['completion_tokens']
            row['completion_tokens'] = usage_count if usage_count is not None else token_count
        if not done: raise RuntimeError('stream ended before [DONE]')
        if row['completion_tokens'] < 2: raise RuntimeError('completion_tokens < 2')
        if not row['t_first']: raise RuntimeError('no answer content')
    except Exception as e:
        row['error'] = f'{type(e).__name__}: {e}'
    finally:
        row['stream_broken'] = started and not done
        row['t_end'] = stamp()
        if conn: conn.close()
    return row

class Writer:
    def __init__(self, path):
        self.path = Path(path); self.path.parent.mkdir(parents=True, exist_ok=True); self.lock = threading.Lock()
    def write(self, row):
        with self.lock, self.path.open('a', encoding='utf-8') as f:
            f.write(json.dumps(row, ensure_ascii=False) + '\n'); f.flush()

def run_level(config, n, run, ids, payloads, url, key, tag, writer, duration=70, on_start=None):
    wall, mono = time.time(), time.monotonic()
    level_start = stamp(wall)
    if on_start: on_start(wall, mono)
    def worker(user):
        j = 0
        while time.monotonic() < mono + duration:
            item = ids[(user+j) % len(ids)]; j += 1
            writer.write(request(url, key, payloads[item], dict(tag=tag, config=config, n=n, run=run, user=user, item_id=item, level_start=level_start)))
    threads = [threading.Thread(target=worker, args=(u,)) for u in range(n)]
    for t in threads: t.start()
    for t in threads: t.join()
    return level_start

def common_args(p):
    p.add_argument('--manifest', required=True); p.add_argument('--images', required=True)
    p.add_argument('--prompt', default='/root/hw/results/train/prompt.md')
    p.add_argument('--url', default='http://127.0.0.1:8080/v1/chat/completions')
    p.add_argument('--raw', default='/root/hw/results/serving/loadgen_raw.jsonl')
    p.add_argument('--tag', default=os.environ.get('STUDENT_TAG'), required=not bool(os.environ.get('STUDENT_TAG')))

def prepare(a):
    nonce = os.environ.get('NONCE')
    if not nonce: raise SystemExit('Set NONCE in the environment')
    return inputs(a.manifest, a.images, nonce, a.prompt)

def main():
    from summarize import read_rows, level_summary
    p = argparse.ArgumentParser(description=__doc__); common_args(p)
    p.add_argument('--config', choices=['c1','c2','c3'], required=True)
    a = p.parse_args(); ids, payloads = prepare(a); writer = Writer(a.raw)
    existing = read_rows(a.raw); failures = 0
    for n in LEVELS:
        previous = [r for r in existing if r['config'] == a.config and r['n'] == n]
        if previous:
            raise SystemExit('Existing run found; archive explicitly before starting another run')
        run_level(a.config,n,1,ids,payloads,a.url,os.environ.get('AI_API_KEY'),a.tag,writer)
        rows = read_rows(a.raw); result = level_summary([r for r in rows if r['config']==a.config and r['n']==n and r['run']==1])
        print(json.dumps(result), flush=True)
        failures = 0 if result['pass'] else failures + 1
        if failures == 2: break
if __name__ == '__main__': main()

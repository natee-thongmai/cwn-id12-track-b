#!/usr/bin/env python3
"""Resumable verified file transfer over SSH, or to a local path for testing."""
import argparse, hashlib, os, pathlib, subprocess, sys

def digest(data): return hashlib.sha256(data).hexdigest()
def main():
 p=argparse.ArgumentParser();p.add_argument('source');p.add_argument('destination');p.add_argument('--chunk-size',type=int,default=4*1024*1024);p.add_argument('--remote',action='store_true');a=p.parse_args()
 if a.chunk_size<=0: p.error('chunk size must be positive')
 src=pathlib.Path(a.source); dest=a.destination
 # Remote executes this same script's receive mode through stdin; filenames are argv, never shell-interpolated.
 if a.remote:
  import shlex
  command='python3 -c '+shlex.quote(RECEIVER)+' '+shlex.quote(dest)+' '+str(a.chunk_size)
  proc=subprocess.Popen(['ssh',os.environ['XFER_HOST'],command],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
  try: transfer(src,proc.stdin,proc.stdout,a.chunk_size)
  finally: proc.stdin.close()
  if proc.wait(): raise RuntimeError('remote receiver failed')
 else:
  proc=subprocess.Popen([sys.executable,'-c',RECEIVER,dest,str(a.chunk_size)],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
  try: transfer(src,proc.stdin,proc.stdout,a.chunk_size)
  finally: proc.stdin.close()
  if proc.wait(): raise RuntimeError('receiver failed')
def transfer(src,out,inp,size):
 with src.open('rb') as f:
  while chunk:=f.read(size):
   h=digest(chunk);out.write((str(len(chunk))+' '+h+'\n').encode());out.flush();answer=inp.readline().strip()
   if answer==b'SEND': out.write(chunk);out.flush();answer=inp.readline().strip()
   if answer!=b'OK': raise RuntimeError('chunk verification failed')
  out.write(b'END '+digest(src.read_bytes()).encode()+b'\n');out.flush()
  if inp.readline().strip()!=b'OK': raise RuntimeError('file verification failed')
RECEIVER=r'''import sys,os,hashlib
p=sys.argv[1]; size=int(sys.argv[2]); tmp=p+'.tmp'; os.makedirs(os.path.dirname(os.path.abspath(p)),exist_ok=True)
f=open(tmp,'r+b' if os.path.exists(tmp) else 'w+b'); pos=0
while True:
 line=sys.stdin.buffer.readline().decode().strip().split()
 if not line: raise SystemExit(1)
 if line[0]=='END':
  f.truncate(pos);f.flush();f.seek(0);h=hashlib.sha256()
  while b:=f.read(size):h.update(b)
  if h.hexdigest()!=line[1]: print('BAD',flush=True);raise SystemExit(1)
  f.close();os.replace(tmp,p);print('OK',flush=True);break
 n=int(line[0]); expected=line[1];f.seek(pos); old=f.read(n)
 if len(old)==n and hashlib.sha256(old).hexdigest()==expected: print('OK',flush=True)
 else:
  print('SEND',flush=True);data=sys.stdin.buffer.read(n)
  if len(data)!=n or hashlib.sha256(data).hexdigest()!=expected: print('BAD',flush=True);raise SystemExit(1)
  f.seek(pos);f.write(data);f.flush();print('OK',flush=True)
 pos+=n
'''
if __name__=='__main__': main()

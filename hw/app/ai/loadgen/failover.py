#!/usr/bin/env python3
import argparse
import os
from pathlib import Path
import subprocess
import threading
import time
from loadgen import common_args, prepare, Writer, run_level, stamp
from summarize import read_rows, summary, atomic_json, failover_summary

def main():
    p=argparse.ArgumentParser(); common_args(p)
    p.add_argument('--timeline',default='/root/hw/results/serving/failover_timeline.json')
    p.add_argument('--stop-script',default=str(Path(__file__).resolve().parent.parent/'serve'/'stop_group.sh'))
    a=p.parse_args(); ids,payloads=prepare(a)
    if Path(a.timeline).exists() or any(r['config']=='failover' for r in read_rows(a.raw)):
        raise SystemExit('Existing failover run found; archive explicitly first')
    c3=summary(read_rows(a.raw))['c3']
    if not c3['levels']: raise SystemExit('Measure c3 before running failover')
    capacity=c3['capacity']; n=max(1,capacity//2)
    state={'tag':a.tag,'n_users':n,'stopped_upstreams':['127.0.0.1:8002'],'restart_utc':None}
    stop_errors=[]
    def on_start(wall,mono):
        state['t0_utc']=stamp(wall)
        def stop():
            time.sleep(max(0,mono+30-time.monotonic()))
            state['stop_utc']=stamp()
            try:
                subprocess.run([a.stop_script],check=True)
            except Exception as e: stop_errors.append(str(e))
        threading.Thread(target=stop,daemon=True).start()
    run_level('failover',n,1,ids,payloads,a.url,os.environ.get('AI_API_KEY'),a.tag,Writer(a.raw),duration=90,on_start=on_start)
    if stop_errors: raise SystemExit('Stop failed: '+stop_errors[0])
    state.update(failover_summary(read_rows(a.raw),state))
    atomic_json(a.timeline,state)
    print('Failover complete; replica remains stopped until explicitly restarted.')
if __name__=='__main__': main()

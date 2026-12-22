#!/usr/bin/env python3
"""Generate validation comparisons and an owner-only hidden review worksheet."""
import argparse, json, pathlib
from evaluate import atomic, read_rows
from metrics import json_valid_pct, total_exact_pct, items_exact_pct

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--results-dir',type=pathlib.Path,default=pathlib.Path('/root/hw/results'))
    p.add_argument('--output',type=pathlib.Path)
    a=p.parse_args(); root=a.results_dir; rows=read_rows(root/'train/val_predictions.jsonl')
    lines=['# Validation comparison','','| Model | JSON valid % | Total exact % | Items exact % |','|---|---:|---:|---:|']
    for model in ('baseline','trained'):
        subset=[x for x in rows if x['model']==model]
        if not subset: raise ValueError('Missing validation predictions for '+model)
        answers=[x['answer'] for x in subset]; truths=[x['truth'] for x in subset]
        lines.append('| '+model+' | '+' | '.join(f'{f(answers,truths):.1f}' for f in (json_valid_pct,total_exact_pct,items_exact_pct))+' |')
    lines += ['', '## Hidden evaluation: owner visual review (M4b)', '', 'On the rental machine, inspect the trained predictions below against the corresponding original images yourself. Select 3–10 confirmed wrong IDs (fewer than 10 only if fewer are actually wrong), and record each ID and its reason here. Do not send hidden images to any LLM. Candidate IDs alone are not claims of error.', '', '| Confirmed wrong ID | Reason |', '|---|---|', '', '### IDs available for manual review', '']
    hidden=read_rows(root/'quality/predictions.jsonl')
    lines += ['- `'+x['id'].replace('`','')+'`'+(' (request error)' if x['error'] else '') for x in hidden]
    out=a.output or root/'train/COMPARE.md'
    if out.exists(): raise FileExistsError('Refusing to overwrite existing comparison: '+str(out))
    atomic(out,'\n'.join(lines)+'\n')
if __name__=='__main__': main()

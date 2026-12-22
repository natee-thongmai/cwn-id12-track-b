"""B08 copy of the answer + metric rules (CONTRACT §8.1 scope `answer` + `metric`), stdlib only.

Used for the validation metric during training and for checking the training targets. It must give
the same results as hw/app/ai/eval/rules.py (B09) and hw/app/web/lib/rules.mjs (B04) on
hw/test/vectors/rules-vectors.json. Also builds the training target text from CORD ground truth.
"""
from __future__ import annotations

import json
import math
import re

MAX_TOKENS = 512
_NOT_DIGIT = re.compile(r"[^0-9]")
_FENCE = re.compile(r"^```(?:json)?\s*(.*?)\s*```$", re.S)


def money_to_int(v):
    """Keep ASCII 0-9 only, read as int; nothing left -> None. Non-strings per D17."""
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        s = str(v)
    elif isinstance(v, str):
        s = v
    else:
        return None
    digits = _NOT_DIGIT.sub("", s)
    return int(digits) if digits else None


def extract_json_body(text: str) -> dict:
    s = text.strip()
    lead = len(text) - len(text.lstrip())
    m = _FENCE.match(s)
    if m:
        return {"body": m.group(1), "offset": lead + m.start(1)}
    return {"body": s, "offset": lead}


def _reject_constant(name):
    raise ValueError(f"non-RFC-8259 constant {name}")


def parse_json_object(text: str):
    body = extract_json_body(text)["body"]
    try:
        o = json.loads(body, parse_constant=_reject_constant)
    except (ValueError, RecursionError):
        return None
    return o if isinstance(o, dict) else None


def is_truncated(completion_tokens, finish_reason) -> bool:
    return (completion_tokens is not None and completion_tokens >= MAX_TOKENS) or finish_reason == "length"


_WS = " \t\n\r"


def _skip_ws(s: str, i: int) -> int:
    while i < len(s) and s[i] in _WS:
        i += 1
    return i


def find_total_span(text: str):
    """UTF-8 byte span [start, end] in the full text of the value of the top-level key `total`."""
    o = parse_json_object(text)
    if o is None or "total" not in o:
        return None
    eb = extract_json_body(text)
    body, offset = eb["body"], eb["offset"]
    dec = json.JSONDecoder()
    i = _skip_ws(body, 0)
    if i >= len(body) or body[i] != "{":
        return None
    i += 1
    found = None
    while True:
        i = _skip_ws(body, i)
        if i < len(body) and body[i] == "}":
            break
        key, i = json.decoder.scanstring(body, i + 1)
        i = _skip_ws(body, i)
        i += 1  # ':'
        vs = _skip_ws(body, i)
        val, ve = dec.raw_decode(body, vs)
        if key == "total":
            found = (vs + 1, ve - 1) if isinstance(val, str) else (vs, ve)
        i = _skip_ws(body, ve)
        if i < len(body) and body[i] == ",":
            i += 1
            continue
        break
    if found is None:
        return None
    a, b = offset + found[0], offset + found[1]
    enc = lambda k: len(text[:k].encode("utf-8", "surrogatepass"))  # noqa: E731
    return [enc(a), enc(b)]


def select_total_logprobs(text: str, tokens: list) -> list:
    span = find_total_span(text)
    if span is None or span[0] == span[1]:
        return []
    start, end = span
    out, pos = [], 0
    for t in tokens:
        b = t.get("bytes")
        n = len(b) if b is not None else len(t["token"].encode("utf-8", "surrogatepass"))
        b0, b1 = pos, pos + n
        pos = b1
        if b0 < end and b1 > start:
            out.append({"token": t["token"], "logprob": t["logprob"]})
    return out


def conf_pct(logprobs: list) -> int:
    if not logprobs:
        return 100
    s = 0.0
    for t in logprobs:
        s += t["logprob"]
    v = math.floor(math.exp(s) * 100)
    return max(0, min(100, v))


def parse_model_text(text: str, total_logprobs, completion_tokens):
    if is_truncated(completion_tokens, None):
        return None
    o = parse_json_object(text)
    if o is None:
        return None
    items = o.get("items")
    items = items if isinstance(items, list) else []
    sum_items = 0
    for it in items:
        if isinstance(it, dict):
            sum_items += money_to_int(it.get("price")) or 0
    return {"total": money_to_int(o.get("total")), "n_items": len(items),
            "sum_items": sum_items, "conf_pct": conf_pct(total_logprobs or [])}


def answer_from_raw(raw: dict):
    return parse_model_text(raw["text"], raw["logprobs"], raw["completion_tokens"])


def _first(x):
    if isinstance(x, list):
        return x[0] if x else None
    return x


def _menu(g: dict) -> list:
    menu = g.get("menu")
    if menu is None:
        return []
    return menu if isinstance(menu, list) else [menu]


def truth_from_cord(ground_truth: str) -> dict:
    g = json.loads(ground_truth)["gt_parse"]
    menu = _menu(g)
    sum_items = 0
    for m in menu:
        if isinstance(m, dict):
            sum_items += money_to_int(_first(m.get("price"))) or 0
    t = _first(g.get("total"))
    total = money_to_int(_first(t.get("total_price"))) if isinstance(t, dict) else None
    return {"total": total, "n_items": len(menu), "sum_items": sum_items, "conf_pct": 100}


# ----------------------------------------------------------------------------- metrics (PROBLEM §6)

def _pct1(count: int, m: int):
    """count / m * 100 with 1 decimal, half up, integer arithmetic (same rounding as G9)."""
    if m == 0:
        return None
    x10 = (count * 2000 + m) // (2 * m)
    return x10 / 10


def json_valid_pct(answers: list, truths: list):
    return _pct1(sum(1 for a in answers if a is not None), len(truths))


def total_exact_pct(answers: list, truths: list):
    return _pct1(sum(1 for a, t in zip(answers, truths) if a is not None and a["total"] == t["total"]),
                 len(truths))


def items_exact_pct(answers: list, truths: list):
    return _pct1(sum(1 for a, t in zip(answers, truths)
                     if a is not None and a["n_items"] == t["n_items"] and a["sum_items"] == t["sum_items"]),
                 len(truths))


# ----------------------------------------------------------------------------- training target

def _as_text(v):
    v = _first(v)
    if v is None:
        return None
    return v.strip() if isinstance(v, str) else str(v)


def target_from_cord(ground_truth: str) -> dict:
    """The answer the model is trained to give: one entry per gt_parse.menu member (sub-items are not
    split out, so n_items matches the truth), money as printed, key order items -> total (PROBLEM §4)."""
    g = json.loads(ground_truth)["gt_parse"]
    items = []
    for m in _menu(g):
        if isinstance(m, dict):
            items.append({"name": _as_text(m.get("nm")), "qty": _as_text(m.get("cnt")),
                          "price": _as_text(m.get("price"))})
        else:
            items.append({"name": _as_text(m), "qty": None, "price": None})
    t = _first(g.get("total"))
    total = _as_text(t.get("total_price")) if isinstance(t, dict) else None
    return {"items": items, "total": total}


def target_text(target: dict) -> str:
    """Exact training string: one compact JSON object (no spaces after , and :), UTF-8 kept as is.
    Compact because the spaced form needs 555-621 tokens on 4 CORD train receipts (> max_tokens 512);
    compact needs at most 493 (AUDIT.md check 3) and ~19% fewer tokens on average."""
    return json.dumps(target, ensure_ascii=False, separators=(",", ":"))

# Web rule mirror.
import csv
import io
from datetime import datetime, timedelta

def r1(a): return 'WARN' if a['total'] is not None and a['total'] >= 500000 else None
def r2(a): return 'WARN' if a['total'] is not None and abs(a['sum_items']-a['total'])*100 > a['total'] else None
def r3(a): return 'ALERT' if a['n_items']==0 else None
def r4(a): return 'INVALID' if a['total'] is None or a['total']<=0 else None
def g7_pick(ss): return next((x for x in ('INVALID','ALERT','WARN','OK') if x in ss),'OK')
def decide_status(a): return 'ERROR' if a is None else g7_pick([r1(a),r2(a),r3(a),r4(a)])
def _result(code): return {'ok':code is None,'code':code}
def g1_batch_size(n): return _result('G1_EMPTY' if n<1 else 'G1_TOO_MANY' if n>30 else None)
def g2_item(name,n): return _result('G2_TYPE' if not re.search(r'\.(jpe?g|png)$',name,re.I) else 'G2_EMPTY' if n==0 else 'G2_SIZE' if n>5242880 else None)
def g3_urgent(n,u): return _result('G3_URGENT_LIMIT' if u and n>5 else None)
def g4_next(u,n,s): return {'pick':'urgent','urgent_streak':s+1} if u and (not n or s<4) else {'pick':'normal','urgent_streak':0} if n else {'pick':None,'urgent_streak':s}
def g4_sequence(queue,s=0):
    q=queue[:]; out=[]
    while q:
        p=g4_next(any(x['urgent'] for x in q),any(not x['urgent'] for x in q),s); s=p['urgent_streak']
        i=next(i for i,x in enumerate(q) if x['urgent']==(p['pick']=='urgent')); out.append(q.pop(i)['id'])
    return out
def g5_after_attempt(attempt,ok): return 'SUCCESS' if ok else 'RETRY' if attempt<3 else 'ERROR'
def g6_check(p,n,u):
    ok=u or p+n<=200
    return {'ok':bool(ok),'http':201 if ok else 429,'retry_after':None if ok else max(60,math.ceil((p+n-200)/8)*60)}
def code_point_length(s): return len(s.strip())
def g8_reason(reason,role): return _result('G8_FORBIDDEN' if role!='reviewer' else 'G8_REASON_SHORT' if code_point_length(reason)<10 else None)
def g9_ok_rate(ok,warn,alert):
    d=ok+warn+alert
    if not d: return {'x10':None,'text':'NA'}
    x=(ok*2000+d)//(2*d); return {'x10':x,'text':f'{x//10}.{x%10}'}
def g10_alert(x): return 'red' if x is not None and x<800 else 'none'
def g11_header(): return 'date,unit,total,ok,warn,alert,invalid,error,ok_rate'
def g11_row(row):
    f=io.StringIO(newline=''); csv.writer(f,lineterminator='\n').writerow([row.get(k) if row.get(k) is not None else '' for k in g11_header().split(',')]); return f.getvalue()[:-1]
def g12_can(role,action): return action in {'staff':['submit','view_results'],'reviewer':['view_results','view_all_units','override','view_report'],'admin':['view_telemetry']}.get(role,[])
def bangkok_date(iso): return (datetime.fromisoformat(iso.replace('Z','+00:00'))+timedelta(hours=7)).date().isoformat()
def attempt_upstream_outcomes(upstream,ok):
    if not upstream or upstream=='-': return []
    a=[x.strip() for x in re.split(r',|\s+:\s+',upstream) if x.strip()]; return [{'upstream':x,'ok':ok if i==len(a)-1 else False} for i,x in enumerate(a)]
def upstream_states(now,us):
    recent=any(x.get('last_ok_ms') is not None and now-x['last_ok_ms']<=30000 for x in us)
    return {x['upstream']:('down' if x.get('last_attempt_ok') is False or (recent and (x.get('last_ok_ms') is None or now-x['last_ok_ms']>30000)) else 'up') for x in us}
def sse_collect(payloads):
    text=''; tokens=[]; reason=None; count=None; done=False; first=None
    for i,p in enumerate(payloads):
        if p=='[DONE]': done=True; break
        obj=json.loads(p); usage=obj.get('usage') or {}; count=usage.get('completion_tokens',count)
        choices=obj.get('choices') or []
        if choices:
            c=choices[0]; content=(c.get('delta') or {}).get('content') or ''
            if content and first is None: first=i
            text+=content; tokens.extend((c.get('logprobs') or {}).get('content') or [])
            if reason is None: reason=c.get('finish_reason')
    return {'text':text,'tokens':tokens,'finish_reason':reason,'completion_tokens':len(tokens) if count is None else count,'done':done,'first_content_index':first}

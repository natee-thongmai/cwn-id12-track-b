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

"""textrules.py against CONTRACT §8.3 and hw/test/vectors/rules-vectors.json (scope answer + metric).

Run: python3 -m unittest discover -s hw/app/ai/train -p "test_*.py"
"""
import json
import math
import os
import sys
import unittest
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import textrules as T  # noqa: E402
from common import REPO_ROOT, load_prompt, REPO_PROMPT  # noqa: E402

VECTORS = REPO_ROOT / "hw" / "test" / "vectors" / "rules-vectors.json"
ROW1 = ('{"items": [{"name": "A", "qty": "1", "price": "10.500"}, {"name": "B", "qty": "1", '
        '"price": "10.500"}], "total": "21.000"}')


class ContractVectors(unittest.TestCase):
    def test_money_to_int(self):
        cases = [("60.000", 60000), ("Rp 1,346,000", 1346000), ("abc", None), ("", None), (None, None),
                 ("-5,000", 5000), ("๑๒๓", None), ("007", 7), (60000, 60000), (True, None), (["60"], None),
                 (60.0, 600)]
        for v, want in cases:
            self.assertEqual(T.money_to_int(v), want, v)

    def test_parse_model_text(self):
        lp2 = [{"token": "2", "logprob": -0.1}, {"token": "1", "logprob": -0.05}]
        cases = [
            (ROW1, lp2, 60, {"total": 21000, "n_items": 2, "sum_items": 21000, "conf_pct": 86}),
            ("\n  ```json\n" + ROW1 + "\n```  \n", [], 60,
             {"total": 21000, "n_items": 2, "sum_items": 21000, "conf_pct": 100}),
            (ROW1, [], 512, None),
            ('{"items": [{"name": "A", "qty": "1", "price": "10.5', [], 40, None),
            ('Here is the JSON: {"items": [], "total": "5"}', [], 20, None),
            ('[{"total": "5"}]', [], 10, None),
            ('{"items": [], "total": null}', [{"token": "null", "logprob": -2.3}], 12,
             {"total": None, "n_items": 0, "sum_items": 0, "conf_pct": 10}),
            ('{"items": [{"name": "A", "qty": "1", "price": null}, "x", {"name": "C", "qty": "1", '
             '"price": "free"}], "total": "Rp 1,346,000"}', [], 50,
             {"total": 1346000, "n_items": 3, "sum_items": 0, "conf_pct": 100}),
            ('{"total": 60000}', [], 8, {"total": 60000, "n_items": 0, "sum_items": 0, "conf_pct": 100}),
            ('{"items": [], "total": 60.0}', [], 10, {"total": 600, "n_items": 0, "sum_items": 0, "conf_pct": 100}),
            ('{"items": [], "total": NaN}', [], 10, None),
            ('{"items": [], "total": "5"}', [{"token": "5", "logprob": -10}], 10,
             {"total": 5, "n_items": 0, "sum_items": 0, "conf_pct": 0}),
        ]
        for text, lp, ct, want in cases:
            self.assertEqual(T.parse_model_text(text, lp, ct), want, text)

    def test_spans(self):
        self.assertEqual(T.find_total_span('{"total": "60.000"}'), [11, 17])
        self.assertEqual(T.find_total_span(
            '{"items": [{"name": "ข้าว", "qty": "1", "price": "5"}], "total": "5"}'), [74, 75])
        self.assertEqual(T.find_total_span('{"items": [], "total": null}'), [23, 27])
        self.assertIsNone(T.find_total_span('{"items": []}'))
        self.assertEqual(T.select_total_logprobs('{"items": []}', [{"token": "{}", "logprob": -1}]), [])
        toks = [{"token": t, "logprob": -0.1} for t in ['{"', 'total', '":', ' "', '2', '1', '"}']]
        self.assertEqual(T.select_total_logprobs('{"total": "21"}', toks),
                         [{"token": "2", "logprob": -0.1}, {"token": "1", "logprob": -0.1}])
        toks = [{"token": t, "logprob": -0.2} for t in ['{"total":', ' "21', '"}']]
        self.assertEqual(T.select_total_logprobs('{"total": "21"}', toks), [{"token": ' "21', "logprob": -0.2}])
        text = '{"items": [{"name": "ข้าว"}], "total": "9"}'
        raw = text.encode("utf-8")
        cut = raw.index('"9"'.encode()) + 1
        toks = [{"token": "�", "logprob": -0.3, "bytes": list(raw[:cut])},
                {"token": "9", "logprob": -0.4, "bytes": list(raw[cut:cut + 1])},
                {"token": '"}', "logprob": -0.5, "bytes": list(raw[cut + 1:])}]
        self.assertEqual(T.select_total_logprobs(text, toks), [{"token": "9", "logprob": -0.4}])

    def test_conf_and_truncation(self):
        self.assertEqual(T.conf_pct([]), 100)
        self.assertEqual(T.conf_pct([{"logprob": math.log(0.905)}]), 90)
        self.assertEqual(T.conf_pct([{"logprob": -0.1}, {"logprob": -0.05}]), 86)
        self.assertEqual(T.conf_pct([{"logprob": -9999.0}]), 0)
        self.assertFalse(T.is_truncated(511, "stop"))
        self.assertTrue(T.is_truncated(512, "stop"))
        self.assertTrue(T.is_truncated(300, "length"))
        self.assertFalse(T.is_truncated(511, None))

    def test_metrics_problem6(self):
        truths = [(60000, 2, 60000), (45500, 3, 45500), (120000, 4, 120000), (33000, 1, 30000), (78000, 5, 78000)]
        answers = [(60000, 2, 60000), (45500, 3, 45500), (120000, 3, 95000), (30000, 1, 30000), (78000, 5, 71000)]
        mk = lambda t: {"total": t[0], "n_items": t[1], "sum_items": t[2], "conf_pct": 100}  # noqa: E731
        A, Tr = [mk(a) for a in answers], [mk(t) for t in truths]
        self.assertEqual(T.json_valid_pct(A, Tr), 100.0)
        self.assertEqual(T.total_exact_pct(A, Tr), 80.0)
        self.assertEqual(T.items_exact_pct(A, Tr), 60.0)
        A[0] = None
        self.assertEqual(T.total_exact_pct(A, Tr), 60.0)
        self.assertEqual(T.total_exact_pct([mk((None, 0, 0))], [mk((None, 0, 0))]), 100.0)
        self.assertEqual(T.total_exact_pct([mk((1, 0, 0))] + [None] * 2, [mk((1, 0, 0))] * 3), 33.3)


class TargetRoundTrip(unittest.TestCase):
    """The training target must parse back (with the shared rules) to exactly the CORD truth."""

    def check(self, gt: dict, want_text=None):
        s = json.dumps(gt)
        tgt = T.target_from_cord(s)
        text = T.target_text(tgt)
        self.assertEqual(list(tgt.keys()), ["items", "total"])
        ans = T.parse_model_text(text, [], 10)
        self.assertEqual(ans, T.truth_from_cord(s))
        if want_text is not None:
            self.assertEqual(text, want_text)

    def test_cases(self):
        self.check({"gt_parse": {"menu": [{"nm": "ES TEH", "cnt": "2", "price": "16.000"},
                                          {"nm": "NASI GORENG", "cnt": "1", "price": "44.000",
                                           "sub": {"nm": "EGG", "price": "5.000"}}],
                                 "total": {"total_price": "60.000"}}},
                   '{"items":[{"name":"ES TEH","qty":"2","price":"16.000"},{"name":"NASI GORENG",'
                   '"qty":"1","price":"44.000"}],"total":"60.000"}')
        self.check({"gt_parse": {"menu": {"nm": ["KOPI", "SUSU"], "price": ["12,000"]},
                                 "total": [{"total_price": ["12,000", "x"]}]}})
        self.check({"gt_parse": {"menu": [{"nm": "A"}], "sub_total": {"subtotal_price": "5"}}})
        self.check({"gt_parse": {"total": {"cashprice": "50,000"}}})


class PromptFile(unittest.TestCase):
    def test_prompt_md(self):
        p = load_prompt(REPO_PROMPT)
        self.assertTrue(p["system"] and p["user"])
        for key in ('"items"', '"name"', '"qty"', '"price"', '"total"', "null"):
            self.assertIn(key, p["system"])
        low = (p["system"] + p["user"]).lower()
        self.assertNotIn("confidence", low)
        self.assertNotIn("```", p["system"] + p["user"])


@unittest.skipUnless(VECTORS.exists(), "hw/test/vectors/rules-vectors.json not written yet (B04)")
class SharedVectorFile(unittest.TestCase):
    def test_answer_and_metric_scope(self):
        data = json.loads(VECTORS.read_text(encoding="utf-8"))
        ran = 0
        for c in data["cases"]:
            if c.get("scope") not in ("answer", "metric"):
                continue
            fn = getattr(T, c["fn"], None)
            if fn is None:
                continue
            with self.subTest(c["id"]):
                self.assertEqual(fn(*c["args"]), c["expect"])
            ran += 1
        self.assertGreater(ran, 0)


if __name__ == "__main__":
    unittest.main()

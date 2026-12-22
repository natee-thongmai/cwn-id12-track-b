"""RU-UNIT helper (B14): Python counterparts · usage: python3 -I py_units.py <repo root> <case> · prints one JSON object"""
import importlib.util
import json
import sys

repo, which = sys.argv[1], sys.argv[2]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.path.insert(0, path.rsplit('/', 1)[0])
    spec.loader.exec_module(mod)
    sys.path.pop(0)
    return mod


out = {}
if which == 'ANS3':
    for key, path in (('train_textrules', f'{repo}/hw/app/ai/train/textrules.py'), ('eval_rules', f'{repo}/hw/app/ai/eval/rules.py')):
        m = load(key, path)
        out[key] = {
            'money': [m.money_to_int(v) for v in ('60.000', 'Rp 1,346,000', 'abc', '', None)],
            'total': [(m.parse_model_text(t, [], 10) or {}).get('total') for t in ('{"items":[],"total":60.0}', '{"items":[],"total":60000}')],
        }
if which == 'AI2':
    m = load('metrics', f'{repo}/hw/app/ai/eval/metrics.py')
    truths = [{'total': 60000, 'n_items': 2, 'sum_items': 60000}, {'total': 45500, 'n_items': 3, 'sum_items': 45500},
              {'total': 120000, 'n_items': 4, 'sum_items': 120000}, {'total': 33000, 'n_items': 1, 'sum_items': 30000},
              {'total': 78000, 'n_items': 5, 'sum_items': 78000}]
    answers = [{'total': 60000, 'n_items': 2, 'sum_items': 60000, 'conf_pct': 90}, {'total': 45500, 'n_items': 3, 'sum_items': 45500, 'conf_pct': 90},
               {'total': 120000, 'n_items': 3, 'sum_items': 95000, 'conf_pct': 90}, {'total': 30000, 'n_items': 1, 'sum_items': 30000, 'conf_pct': 90},
               {'total': 78000, 'n_items': 5, 'sum_items': 71000, 'conf_pct': 90}]
    out = {'json_valid_pct': m.json_valid_pct(answers, truths), 'total_exact_pct': m.total_exact_pct(answers, truths),
           'items_exact_pct': m.items_exact_pct(answers, truths)}
print(json.dumps(out))

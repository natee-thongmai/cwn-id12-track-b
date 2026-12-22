import json, pathlib, unittest
import rules, metrics
class Vectors(unittest.TestCase):
    def test_vectors(self):
        path=pathlib.Path(__file__).resolve().parents[3]/'test/vectors/rules-vectors.json'
        for c in json.loads(path.read_text())['cases']:
            if c['scope'] not in ('rules','answer','metric','stream'): continue
            with self.subTest(id=c['id']):
                fn=getattr(metrics if c['scope']=='metric' else rules,c['fn'])
                self.assertEqual(fn(*c['args']),c['expect'])

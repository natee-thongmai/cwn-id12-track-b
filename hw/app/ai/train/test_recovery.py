"""Exercise CSV crash recovery without loading a model or using a GPU."""
import csv
import hashlib
import json
import os
import tempfile
import unittest
from argparse import Namespace
from pathlib import Path
from unittest.mock import patch

from common import TRAIN_LOG_HEADER, VAL_LOG_HEADER, env_identity, replace_dir_atomic
from train import check_split, recover_log, train_config


class LogRecovery(unittest.TestCase):
    def setUp(self):
        base = Path(__file__).parent / ".smoke"
        base.mkdir(exist_ok=True)
        self.tmp = tempfile.TemporaryDirectory(dir=base)
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "log.csv"

    def write(self, header, rows):
        with self.path.open("w", newline="", encoding="utf-8") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(header)
            w.writerows(rows)

    def test_train_rows_rollback(self):
        rows = [["tag", "2026-01-01T00:00:00.000Z", i, "1.0", "1", "0.1", "0"] for i in (1, 2, 3)]
        self.write(TRAIN_LOG_HEADER, rows)
        recover_log(self.path, TRAIN_LOG_HEADER, "step", 2, "tag")
        with self.path.open(newline="", encoding="utf-8") as f:
            self.assertEqual([r["step"] for r in csv.DictReader(f)], ["1", "2"])

    def test_val_duplicate_and_bad_timestamp_rejected(self):
        row = ["tag", "2026-01-01T00:00:00.000Z", 1, 2, "1", "50.0"]
        self.write(VAL_LOG_HEADER, [row, row])
        with self.assertRaises(ValueError):
            recover_log(self.path, VAL_LOG_HEADER, "epoch", 1, "tag")
        row[1] = "2026-01-01T00:00:00+07:00"
        self.write(VAL_LOG_HEADER, [row])
        with self.assertRaises(ValueError):
            recover_log(self.path, VAL_LOG_HEADER, "epoch", 1, "tag")

    def test_repeated_interruption_preserves_checkpoint(self):
        base = Path(self.tmp.name)
        old, current, new = base / "ckpt.old", base / "ckpt", base / "ckpt.tmp"
        old.mkdir()
        (old / "state").write_text("previous")
        new.mkdir()
        (new / "state").write_text("next")
        import os
        real_replace = os.replace

        def interrupt_second_rename(src, dst):
            if Path(src) == current:
                raise OSError("simulated interruption")
            return real_replace(src, dst)

        with patch("common.os.replace", side_effect=interrupt_second_rename):
            with self.assertRaises(OSError):
                replace_dir_atomic(new, current)
        self.assertEqual((current / "state").read_text(), "previous")
        replace_dir_atomic(new, current)
        self.assertEqual((current / "state").read_text(), "next")

    def test_split_checks_actual_image_bytes(self):
        base = Path(self.tmp.name)
        image = base / "image.jpg"
        image.write_bytes(b"original image")
        sha = hashlib.sha256(image.read_bytes()).hexdigest()
        rows = {"train": [{"id": "train_000", "sha256": sha, "image": image.name}], "val": []}
        split = base / "split.json"
        split.write_text(json.dumps({"train": [{"id": "train_000", "sha256": sha}], "val": []}))
        check_split(rows, split, True, base)
        image.write_bytes(b"modified image")
        with self.assertRaises(SystemExit):
            check_split(rows, split, True, base)


class TrainConfigSeed(unittest.TestCase):
    def test_derived_seed_is_integer_before_and_after_completion(self):
        nonce = "smoke1234567"
        with patch.dict(os.environ, {"NONCE": nonce, "STUDENT_TAG": "hw-12b-smoke1", "SEED": ""}):
            ident = env_identity("test")
        args = Namespace(base_model="fake", lr=0.001, image_size=256, rank=8, alpha=16,
                         dropout=0.0, grad_accum=1, warmup_steps=1, decay_frac=0.1)
        state = {"plan": {"epochs": 2}, "epochs_done": 2, "steps_per_epoch": 1,
                 "n_train": 1, "n_val": 1, "prompt_sha256": "", "split_sha256": ""}
        expected = int(hashlib.sha256(nonce.encode()).hexdigest()[:8], 16)
        for done in (False, True):
            state["done"] = done
            config = train_config(args, ident, state, "fake", None)
            self.assertIs(type(config["seed"]), int)
            self.assertEqual(config["seed"], expected)
            self.assertNotIn(nonce, json.dumps(config))


if __name__ == "__main__":
    unittest.main()

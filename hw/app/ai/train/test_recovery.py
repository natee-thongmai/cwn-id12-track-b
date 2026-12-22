"""Exercise CSV crash recovery without loading a model or using a GPU."""
import csv
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from common import TRAIN_LOG_HEADER, VAL_LOG_HEADER, replace_dir_atomic
from train import recover_log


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


if __name__ == "__main__":
    unittest.main()

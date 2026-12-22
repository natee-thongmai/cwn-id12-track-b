"""Exercise CSV crash recovery without loading a model or using a GPU."""
import csv
import tempfile
import unittest
from pathlib import Path

from common import TRAIN_LOG_HEADER, VAL_LOG_HEADER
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


if __name__ == "__main__":
    unittest.main()

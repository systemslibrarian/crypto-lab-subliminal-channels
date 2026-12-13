import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from labkit.game import FIXTURE, MESSAGE, GameError, SubliminalGame
from solutions.compare import adversary


class KitTests(unittest.TestCase):
    def test_fixture_schema_and_signature_widths(self):
        self.assertEqual(FIXTURE["message"], MESSAGE)
        self.assertEqual(len(bytes.fromhex(FIXTURE["public_key_hex"])), 65)
        self.assertEqual(len(bytes.fromhex(FIXTURE["deterministic_signature_hex"])), 64)
        self.assertTrue(all(len(bytes.fromhex(value)) == 64 for value in FIXTURE["randomized_signature_hex"]))

    def test_known_comparison_is_exact_and_constant_control_is_half(self):
        known = sum(SubliminalGame(bit).finish(adversary(SubliminalGame(bit))) for bit in (0, 1))
        constant = sum(SubliminalGame(bit).finish(0) for bit in (0, 1))
        self.assertEqual(known, 2)
        self.assertEqual(constant, 1)

    def test_budget_message_and_sticky_failures(self):
        changed = SubliminalGame(0)
        with self.assertRaisesRegex(GameError, "exact public"):
            changed.sign("different")
        with self.assertRaisesRegex(GameError, "exact public"):
            changed.sign(MESSAGE)
        repeat = SubliminalGame(1)
        repeat.sign(MESSAGE)
        repeat.sign(MESSAGE)
        with self.assertRaisesRegex(GameError, "at most twice"):
            repeat.sign(MESSAGE)

    def test_types_and_closed_state_fail_closed(self):
        self.assertTrue(SubliminalGame(1).finish(True))
        self.assertTrue(SubliminalGame(0).finish(False))
        for answer in (-1, 2, "0", None):
            game = SubliminalGame(0)
            with self.assertRaisesRegex(GameError, "exactly integer"):
                game.finish(answer)
        closed = SubliminalGame(0)
        closed.finish(0)
        with self.assertRaisesRegex(GameError, "already closed"):
            closed.sign(MESSAGE)


if __name__ == "__main__":
    unittest.main()

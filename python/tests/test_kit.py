"""Tests for the take-home kit. Run from the python/ folder or the lab root:

    python3 -m unittest discover -s tests -v
"""

import json
import os
import subprocess
import sys
import time
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import oracle as lab  # noqa: E402
import run_game  # noqa: E402
from labkit import game as game_module  # noqa: E402
from labkit import p256  # noqa: E402
from labkit.game import (  # noqa: E402
    ANSWER, CALL_LIMIT, CLOSED, ENTROPY_BYTES, MESSAGE, NOT_VERIFIED, TOO_MANY_CALLS,
    WRONG_MESSAGE, GameError, SigningGame,
)

FIXTURE = json.loads((ROOT / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
FIXTURE_KEY = int(FIXTURE["secret_key_hex"], 16)
STARTER = (ROOT / "starters" / "distinguisher.py").read_text(encoding="utf-8")
SOLUTION = (ROOT / "solutions" / "compare.py").read_text(encoding="utf-8")
# The control: the solution with its idea removed. It looks at one signature only.
CONTROL = SOLUTION.replace("second = oracle.sign(MESSAGE)", "second = first")

# RFC 6979, appendix A.2.5: P-256 with SHA-256.
RFC_KEY = 0xC9AFA9D845BA75166B5C215767B1D6934E50C3DB36E89B127B8A622B120F6721
RFC_UX = "60FED4BA255A9D31C961EB74C6356D68C049B8923B61FA6CE669622E60F29FB6"
RFC_UY = "7903FE1008B8BC99A41AE9E95628BC64F2F1B20C2D7E9F5177A3C294D4462299"
RFC_VECTORS = {
    b"sample": ("EFD48B2AACB6A8FD1140DD9CD45E81D69D2C877B56AAF991C34D0EA84EAF3716",
                "F7CB1C942D657C41D436C7A1B6E29F65F3E900DBB9AFF4064DC4AB2F843ACDA8"),
    b"test": ("F1ABB023518351CD71D881567B1EA663ED3EFCF6C5132B354F28D3B0B7D38367",
              "019F4113742A2B14BD25926B49C649155F267E60D3814B4C0CC84250E46F0083"),
}


def bits(*values):
    """A random source for a game: the given 1-byte samples for b, then fresh bytes for the entropy."""
    queue = list(values)

    def draw(size):
        if size == 1:
            return bytes([queue.pop(0)])
        return os.urandom(size)

    return draw


def fixed_bit(bit, key=None):
    options = {"random_bytes": bits(bit)}
    if key is not None:
        options["new_secret_key"] = lambda: key
    return SigningGame(**options)


def play(source, games=1, time_limit=run_game.TIME_LIMIT, **options):
    """Play `games` fresh games with one separate Python process, as run_game.py does."""
    with run_game.Runner(source, time_limit=time_limit) as runner:
        return [runner.play(lab.create_game(**options)) for _ in range(games)]


class P256Tests(unittest.TestCase):
    def test_rfc6979_vectors_with_low_s(self):
        public = p256.public_key(RFC_KEY)
        self.assertEqual(public.hex().upper(), "04" + RFC_UX + RFC_UY)
        for message, (r, s) in RFC_VECTORS.items():
            signature = p256.sign(message, RFC_KEY)
            self.assertEqual(signature[:32].hex().upper(), r)
            published_s = int(s, 16)
            self.assertEqual(int.from_bytes(signature[32:], "big"), min(published_s, p256.N - published_s))
            self.assertTrue(p256.verify(signature, message, public))
            self.assertFalse(p256.verify(signature, message + b"!", public))

    def test_reproduces_the_lab_fixture(self):
        message = FIXTURE["message"].encode("utf-8")
        public = bytes.fromhex(FIXTURE["public_key_hex"])
        self.assertEqual(p256.public_key(FIXTURE_KEY), public)
        self.assertEqual(p256.sign(message, FIXTURE_KEY).hex(), FIXTURE["deterministic_signature_hex"])
        # The fixture's two randomized signatures used 32 zero bytes and 32 one bytes as extra entropy.
        extras = (bytes(32), bytes([1]) * 32)
        for extra, expected in zip(extras, FIXTURE["randomized_signature_hex"]):
            self.assertEqual(p256.sign(message, FIXTURE_KEY, extra).hex(), expected)
            self.assertTrue(p256.verify(bytes.fromhex(expected), message, public))

    def test_verify_refuses_malformed_input(self):
        message = FIXTURE["message"].encode("utf-8")
        public = bytes.fromhex(FIXTURE["public_key_hex"])
        good = bytes.fromhex(FIXTURE["deterministic_signature_hex"])
        self.assertFalse(p256.verify(good[:63], message, public))
        self.assertFalse(p256.verify(bytes(64), message, public))
        self.assertFalse(p256.verify(good, message, public[:64]))
        self.assertFalse(p256.verify(good, message, b"\x04" + bytes(64)))

    def test_fresh_keys_are_in_range(self):
        keys = {p256.new_secret_key() for _ in range(5)}
        self.assertEqual(len(keys), 5)
        self.assertTrue(all(1 <= key < p256.N for key in keys))


class GameTests(unittest.TestCase):
    def test_constants_match_the_page(self):
        self.assertEqual(MESSAGE, FIXTURE["message"])
        self.assertEqual(CALL_LIMIT, 2)
        self.assertEqual(ENTROPY_BYTES, 32)
        self.assertEqual(lab.EXERCISES, ("repeat-or-random",))

    def test_rfc6979_world_repeats_and_entropy_world_does_not(self):
        same = fixed_bit(0)
        first, second = same.sign(MESSAGE), same.sign(MESSAGE)
        self.assertEqual(first, second)
        different = fixed_bit(1)
        first, second = different.sign(MESSAGE), different.sign(MESSAGE)
        self.assertNotEqual(first, second)
        for signature in (first, second):
            self.assertEqual(len(signature), 64)
            self.assertTrue(p256.verify(signature, MESSAGE.encode("utf-8"), different._public))

    def test_b_is_the_low_bit_of_a_fresh_random_byte(self):
        for sample, bit in ((0x02, 0), (0x03, 1), (0xFE, 0), (0xFF, 1)):
            self.assertEqual(SigningGame(random_bytes=bits(sample))._bit, bit)
        drawn = []

        def record(size):
            drawn.append(size)
            return bytes([1]) if size == 1 else bytes(size)

        game = SigningGame(random_bytes=record)
        game.sign(MESSAGE)
        game.sign(MESSAGE)
        self.assertEqual(drawn, [1, ENTROPY_BYTES, ENTROPY_BYTES])

    def test_every_game_has_a_new_key(self):
        # RFC 6979 repeats a signature only for the same key, so three different signatures mean three keys.
        first = {fixed_bit(0).sign(MESSAGE) for _ in range(3)}
        self.assertEqual(len(first), 3)
        with mock.patch.object(p256.secrets, "randbelow", return_value=41) as draw:
            self.assertEqual(SigningGame(random_bytes=bits(0))._secret, 42)
        draw.assert_called_once_with(p256.N - 1)

    def test_defaults_use_the_secrets_module(self):
        with mock.patch.object(game_module.secrets, "token_bytes", side_effect=bits(0x05)) as draw:
            game = SigningGame()
        self.assertEqual(game._bit, 1)
        draw.assert_called_once_with(1)

    def test_win_rule_and_texts(self):
        for bit in (0, 1):
            for guess in (0, 1):
                outcome = fixed_bit(bit).finish(guess)
                self.assertEqual(outcome.won, guess == bit)
                self.assertEqual(outcome.title, "Correct signing mode" if guess == bit else "Incorrect signing mode")
                world = "RFC 6979" if bit == 0 else "fresh extra entropy"
                self.assertEqual(outcome.detail, f"You answered {guess}. This game used b = {bit} ({world}).")

    def test_message_rules_and_sticky_failure(self):
        for argument in ("different", MESSAGE + " ", MESSAGE.lower(), MESSAGE.encode("utf-8"), [], [MESSAGE, MESSAGE], 0, None):
            game = fixed_bit(0)
            with self.assertRaisesRegex(GameError, WRONG_MESSAGE):
                game.sign(argument)
            with self.assertRaisesRegex(GameError, WRONG_MESSAGE):
                game.sign(MESSAGE)
            with self.assertRaisesRegex(GameError, WRONG_MESSAGE):
                game.finish(0)

    def test_two_calls_at_most(self):
        game = fixed_bit(1)
        game.sign(MESSAGE)
        game.sign(MESSAGE)
        with self.assertRaisesRegex(GameError, TOO_MANY_CALLS):
            game.sign(MESSAGE)
        with self.assertRaisesRegex(GameError, TOO_MANY_CALLS):
            game.finish(1)

    def test_every_signature_is_verified_before_it_is_returned(self):
        game = fixed_bit(0)
        with mock.patch.object(game_module.p256, "verify", return_value=False):
            with self.assertRaisesRegex(GameError, NOT_VERIFIED):
                game.sign(MESSAGE)
        with self.assertRaisesRegex(GameError, NOT_VERIFIED):
            game.finish(0)

    def test_answers_and_closed_games(self):
        for answer in (-1, 2, 1.0, "0", None, True, False, [0]):
            with self.assertRaisesRegex(GameError, ANSWER):
                fixed_bit(0).finish(answer)
        closed = fixed_bit(0)
        closed.finish(0)
        with self.assertRaisesRegex(GameError, CLOSED):
            closed.sign(MESSAGE)
        with self.assertRaisesRegex(GameError, CLOSED):
            closed.finish(0)
        with self.assertRaises(GameError):
            lab.create_game("other")


class RunnerTests(unittest.TestCase):
    def test_solution_wins_and_control_and_starter_lose_half(self):
        with mock.patch.object(game_module.secrets, "token_bytes", side_effect=bits(0, 1, 0, 1)):
            solution = play(SOLUTION, games=4)
        self.assertEqual([outcome.won for outcome in solution], [True] * 4)
        self.assertNotEqual(CONTROL, SOLUTION)
        for source in (CONTROL, STARTER):
            with mock.patch.object(game_module.secrets, "token_bytes", side_effect=bits(0, 1)):
                outcomes = play(source, games=2)
            self.assertEqual([outcome.won for outcome in outcomes], [True, False])

    def test_the_program_gets_only_sign(self):
        probes = {
            "return oracle.bit": "has no method 'bit'",
            "return oracle._bit": "has no method '_bit'",
            "return oracle.finish(0)": "has no method 'finish'",
            "oracle.x = 1\n    return 0": "read-only",
        }
        for body, words in probes.items():
            with self.assertRaisesRegex(run_game.GameStopped, words):
                play(f"def adversary(oracle) -> int:\n    {body}\n")

    def test_the_game_is_not_in_the_program_process(self):
        search = """import gc, sys

def found():
    for item in gc.get_objects():
        if type(item).__name__ == "SigningGame":
            return True
        if isinstance(item, dict) and isinstance(item.get("_bit"), int) and isinstance(item.get("_secret"), int):
            return True
    return False

def adversary(oracle) -> int:
    oracle.sign("Fictional document: library board meeting at 14:00")
    if found() or any(name in sys.modules for name in ("labkit.game", "labkit.p256", "oracle")):
        return 1
    return 0
"""
        with mock.patch.object(game_module.secrets, "token_bytes", side_effect=bits(1)):
            self.assertFalse(play(search)[0].won)
        # The same search finds a game made in its own process.
        namespace = {}
        exec(search, namespace)
        game = SigningGame(random_bytes=bits(0))
        self.assertTrue(namespace["found"]())
        del game

    def test_a_caught_error_still_ends_the_game(self):
        source = SOLUTION.replace("    return 0 if", "    try:\n        oracle.sign(MESSAGE)\n    except Exception:\n        pass\n    return 0 if")
        with self.assertRaisesRegex(run_game.GameStopped, TOO_MANY_CALLS):
            play(source)
        wrong = "def adversary(oracle) -> int:\n    try:\n        oracle.sign('other')\n    except Exception:\n        pass\n    return 0\n"
        with self.assertRaisesRegex(run_game.GameStopped, WRONG_MESSAGE):
            play(wrong)
        # A value that cannot be sent never reaches the game, but it still ends the game, as on the page.
        unsendable = "def adversary(oracle) -> int:\n    try:\n        oracle.sign(object())\n    except Exception:\n        pass\n    return 0\n"
        with self.assertRaisesRegex(run_game.GameStopped, "cannot send a value of type object"):
            play(unsendable)

    def test_argument_shapes_as_on_the_page(self):
        for call in ("oracle.sign()", "oracle.sign(MESSAGE, MESSAGE)", "oracle.sign(MESSAGE.encode())", "oracle.sign(bytearray(MESSAGE, 'utf-8'))"):
            with self.assertRaisesRegex(run_game.GameStopped, WRONG_MESSAGE):
                play(f"MESSAGE = {MESSAGE!r}\ndef adversary(oracle) -> int:\n    {call}\n    return 0\n")
        subclass = f"class Text(str):\n    pass\n\ndef adversary(oracle) -> int:\n    return 0 if oracle.sign(Text({MESSAGE!r})) == oracle.sign({MESSAGE!r}) else 1\n"
        with mock.patch.object(game_module.secrets, "token_bytes", side_effect=bits(0)):
            self.assertTrue(play(subclass)[0].won)

    def test_return_values_as_on_the_page(self):
        with mock.patch.object(game_module.secrets, "token_bytes", side_effect=bits(1, 0)):
            outcomes = play("def adversary(oracle) -> int:\n    return True\n", games=1) + play("def adversary(oracle) -> int:\n    return False\n", games=1)
        self.assertEqual([(outcome.guess, outcome.won) for outcome in outcomes], [(1, True), (0, True)])
        cases = {
            "return 1.0": "must return the number 0 or 1",
            "return '1'": "must return the number 0 or 1",
            "return 2": "must return the number 0 or 1",
            "return None": "without returning anything",
        }
        for body, words in cases.items():
            with self.assertRaisesRegex(run_game.GameStopped, words):
                play(f"def adversary(oracle) -> int:\n    {body}\n")
        sneaky = "class Sneaky(int):\n    def __eq__(self, other):\n        return True\n    __hash__ = int.__hash__\n\ndef adversary(oracle) -> int:\n    return Sneaky(2)\n"
        with self.assertRaisesRegex(run_game.GameStopped, ANSWER):
            play(sneaky)

    def test_async_programs_must_await(self):
        source = f"async def adversary(oracle) -> int:\n    first = await oracle.sign({MESSAGE!r})\n    second = await oracle.sign({MESSAGE!r})\n    return 0 if first == second else 1\n"
        self.assertTrue(play(source, games=2)[1].won)
        forgot = f"async def adversary(oracle) -> int:\n    oracle.sign({MESSAGE!r})\n    return 0\n"
        with self.assertRaisesRegex(run_game.GameStopped, "Await every oracle.sign call"):
            play(forgot)

    def test_time_limit(self):
        self.assertEqual(run_game.TIME_LIMIT, 4.0)  # as on the page
        with run_game.Runner("def adversary(oracle) -> int:\n    while True:\n        pass\n", time_limit=0.5) as runner:
            started = time.monotonic()
            with self.assertRaisesRegex(run_game.GameStopped, "longer than 0.5 seconds"):
                runner.play(lab.create_game())
            self.assertLess(time.monotonic() - started, 5.0)

    def test_run_game_as_a_command(self):
        done = subprocess.run([sys.executable, "run_game.py", "solutions/compare.py", "--trials", "10"],
                              cwd=ROOT, capture_output=True, text=True, timeout=120)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn("10/10 wins, success rate 100.00%", done.stdout)
        stopped = subprocess.run([sys.executable, "run_game.py", str(ROOT / "starters" / "distinguisher.py"), "--trials", "0"],
                                 cwd=ROOT, capture_output=True, text=True, timeout=120)
        self.assertNotEqual(stopped.returncode, 0)
        self.assertIn("--trials must be from 1 to 10000", stopped.stderr)


if __name__ == "__main__":
    unittest.main()

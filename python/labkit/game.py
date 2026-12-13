"""Fixture-backed mirror of the browser signing-mode game."""

import json
import secrets
from pathlib import Path

FIXTURE = json.loads((Path(__file__).parents[1] / "fixtures" / "vectors.json").read_text(encoding="utf-8"))
MESSAGE = FIXTURE["message"]


class GameError(Exception):
    """A fail-closed game contract violation."""


class SubliminalGame:
    """One fair deterministic-or-randomized signature-pair experiment."""

    def __init__(self, bit=None):
        self.bit = secrets.randbits(1) if bit is None else bit
        if type(self.bit) is not int or self.bit not in (0, 1):
            raise GameError("The fixture bit must be 0 or 1.")
        deterministic = bytes.fromhex(FIXTURE["deterministic_signature_hex"])
        randomized = tuple(bytes.fromhex(value) for value in FIXTURE["randomized_signature_hex"])
        self.signatures = (deterministic, deterministic) if self.bit == 0 else randomized
        self.calls = 0
        self.closed = False
        self.failure = None

    def _fail(self, error):
        if self.failure is None:
            self.failure = error if isinstance(error, GameError) else GameError(str(error))
        raise self.failure

    def _open(self):
        if self.failure is not None:
            raise self.failure
        if self.closed:
            raise GameError("This game is already closed.")

    def sign(self, message):
        self._open()
        try:
            if type(message) is not str or message != MESSAGE:
                raise GameError("sign expects the exact public fictional message.")
            if self.calls >= 2:
                raise GameError("sign may be called at most twice.")
            signature = self.signatures[self.calls]
            self.calls += 1
            return bytes(signature)
        except Exception as error:
            self._fail(error)

    def finish(self, answer):
        self._open()
        if answer is True or answer is False:
            answer = int(answer)
        if type(answer) is not int or answer not in (0, 1):
            self._fail(GameError("Return exactly integer 0 or 1."))
        self.closed = True
        return answer == self.bit

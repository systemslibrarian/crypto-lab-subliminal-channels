"""The signing game of the Subliminal Channels Challenge, for the take-home kit.

The page plays the same game in the browser with the noble library. This copy
signs with labkit/p256.py. Every game draws a new private key and a fair hidden
bit b from the operating system's secure random source:

    b = 0  RFC 6979: the nonce comes from the key and the message only.
    b = 1  fresh extra entropy: 32 new random bytes go into every nonce
           (RFC 6979, section 3.6).

Your program never gets this object: run_game.py keeps it in its own process
and gives your program an oracle with one method, sign.
"""

import secrets

from . import p256

MESSAGE = "Fictional document: library board meeting at 14:00"
CALL_LIMIT = 2
ENTROPY_BYTES = 32
WORLDS = {0: "RFC 6979", 1: "fresh extra entropy"}

# The same words as the page (src/subliminal-challenge.ts); a unit test there checks them.
WRONG_MESSAGE = "sign expects the exact public fictional message."
TOO_MANY_CALLS = "sign may be called at most twice."
NOT_VERIFIED = "A Challenge signature failed an independent verifier."
ANSWER = "Return exactly the number 0 or 1."
CLOSED = "This game is already closed."


class GameError(Exception):
    """The program broke a rule of the game. The game ends as an error, never as a win or a loss."""


class Outcome:
    """The result of one finished game, as the page shows it."""

    def __init__(self, won, bit, guess, calls):
        self.won = won
        self.bit = bit
        self.guess = guess
        self.calls = calls
        self.title = "Correct signing mode" if won else "Incorrect signing mode"
        self.detail = f"You answered {guess}. This game used b = {bit} ({WORLDS[bit]})."


class SigningGame:
    """One game: a fresh fair bit b and a fresh P-256 key."""

    def __init__(self, random_bytes=None, new_secret_key=None):
        # Both default to the operating system's secure random source (the secrets module).
        self._random_bytes = random_bytes or secrets.token_bytes
        self._bit = self._draw(1)[0] & 1
        self._secret = (new_secret_key or p256.new_secret_key)()
        self._public = p256.public_key(self._secret)
        self._calls = 0
        self._closed = False
        self._failure = None

    def _draw(self, size):
        value = self._random_bytes(size)
        if not isinstance(value, bytes) or len(value) != size:
            raise GameError("The random source returned the wrong number of bytes.")
        return value

    def _check_open(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError(CLOSED)

    def _fail(self, cause):
        if self._failure is None:
            self._failure = cause if isinstance(cause, GameError) else GameError(str(cause))
        raise self._failure

    def sign(self, message):
        """One valid signature on MESSAGE: 64 bytes, r then s. At most two calls in a game."""
        self._check_open()
        try:
            if type(message) is not str or message != MESSAGE:
                raise GameError(WRONG_MESSAGE)
            if self._calls >= CALL_LIMIT:
                raise GameError(TOO_MANY_CALLS)
            self._calls += 1
            data = MESSAGE.encode("utf-8")
            extra = None if self._bit == 0 else self._draw(ENTROPY_BYTES)
            signature = p256.sign(data, self._secret, extra)
            if not p256.verify(signature, data, self._public):
                raise GameError(NOT_VERIFIED)
        except Exception as cause:  # the first broken rule ends the game
            self._fail(cause)
        return signature

    def finish(self, guess):
        """Score the answer. run_game.py has already turned True and False into 1 and 0, as the page does."""
        self._check_open()
        if type(guess) is not int or guess not in (0, 1):
            self._fail(GameError(ANSWER))
        self._closed = True
        return Outcome(guess == self._bit, self._bit, guess, self._calls)

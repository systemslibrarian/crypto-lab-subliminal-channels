# Subliminal Channels: take-home Python kit

This kit plays the page's Challenge on your own computer, with Python 3.10 or newer and no extra packages.

## Start here

```bash
python3 run_game.py starters/distinguisher.py
```

Open `starters/distinguisher.py`, write your idea where it says `TODO`, and run it again. Add `--trials 100`
to play more games. `solutions/compare.py` is a worked answer: try your own idea first.

## The game

Every game makes a new P-256 private key and flips a fair coin `b`:

- `b = 0`, **RFC 6979**: every ECDSA signature uses a secret one-time number `k`, called the nonce. This
  signer makes `k` from the private key and the message only. It uses no randomness.
- `b = 1`, **fresh extra entropy**: the signer mixes 32 new random bytes into the nonce `k` of every
  signature, as RFC 6979, section 3.6 allows.

Both signers make valid ECDSA P-256/SHA-256 signatures, so a verifier accepts all of them.

## Your program

Write `def adversary(oracle) -> int:`.

- `oracle.sign(MESSAGE)` returns one signature: 64 bytes, `r` then `s` (32 bytes each).
  `MESSAGE` is exactly `"Fictional document: library board meeting at 14:00"`.
- You may call `oracle.sign` at most **2** times in one game, always with this message.
- Return `0` (RFC 6979) or `1` (fresh extra entropy). `True` and `False` count as `1` and `0`.
- The helpers of the page are in scope: `hex, xor, blocks, concat, equal, complement, fill`.
- `print(...)` works.

You **win** a game when your answer equals `b`.

The game ends as an **error**, not as a win or a loss, when your program calls `sign` a third time, uses
another message, returns anything else, raises an error, or takes more than 4 seconds. The first broken
rule ends the game, even when your program catches the error, and the batch stops there, as on the page.

As on the page, your program runs in a separate Python process. Its `oracle` has the method `sign` and
nothing else; the key, `b` and the random bytes stay in the other process.

## Results

`run_game.py` prints the page's numbers: the success rate, the signed advantage `2 × success rate − 1`
with its 95% Wilson interval, and how often you answered 0 and 1 in each world. A program that only
guesses wins about half of the games. A sample is not a proof: compare it with your own calculation.

## What is in the kit

| File | What it is |
| --- | --- |
| `run_game.py` | plays fresh games with your program and counts the wins |
| `oracle.py` | makes a fresh game |
| `labkit/game.py` | the game: the coin `b`, the key, the two signers and the rules |
| `labkit/p256.py` | P-256 ECDSA in plain Python, for this classroom game only (slow, not protected against timing) |
| `labkit/helpers.py` | the byte helpers, the same file the page loads |
| `starters/distinguisher.py` | the page's starter |
| `solutions/compare.py` | the page's worked answer |
| `fixtures/vectors.json` | one key, message and signatures made by the lab's noble library; the tests reproduce them |
| `tests/test_kit.py` | the kit's tests: `python3 -m unittest discover -s tests -v` |

The tests check `labkit/p256.py` against the published RFC 6979 test vectors (appendix A.2.5) and against
the fixture, and they check every rule above. The page signs with the noble library in your browser;
this kit gives the same kind of signatures with its own code.

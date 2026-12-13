# Subliminal Channels Python Challenge kit

Implement `def adversary(oracle) -> int:` and return `0` for RFC 6979 deterministic signing or `1` for signing with independent fresh extra entropy. `oracle.sign(MESSAGE)` accepts the exact public fictional message at most twice and returns copied 64-byte P1363 signatures.

```bash
python3 run_game.py starters/distinguisher.py --trials 100
python3 run_game.py solutions/compare.py --trials 100
python3 -m unittest discover -s tests -v
```

The dependency-free native kit uses frozen signatures independently verified by noble and WebCrypto and mirrors the oracle, budgets, result schema, fair prior, and statistics. The browser remains authoritative for fresh real P-256 keys and fresh extra entropy on every randomized signature.

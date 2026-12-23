# Subliminal Channels Challenge contract

Research was completed in the hub’s `distinguish-2` batch before implementation. The five-source cap selected CL29764, CL17081, CL17417, CL11487 and CL21398. Crossref verified all five DOI records on 12 December 2026.

## Game

- Objective: distinguish RFC 6979 deterministic signing from signing with independent fresh extra entropy.
- Entry point: `def adversary(oracle) -> int:`.
- Return schema: Python integer `0` for deterministic signing or `1` for randomized signing. Python booleans follow the shared bit-runner convention and normalize to those two integers; every other value ends the game as an error.
- Success event: the returned class equals the fresh fair hidden bit.
- Oracle: `sign(message)` accepts only `Fictional document: library board meeting at 14:00`, may be called at most twice, and returns an independent copy of a genuine 64-byte IEEE P1363 P-256/SHA-256 signature. Both the pinned noble implementation and native WebCrypto must accept each signature before it crosses the oracle boundary.
- Invalid calls: a different argument, a third call, a malformed or rejected signature, calls after completion, and calls after an earlier failure are rejected. Failures are sticky. The call budget is reserved before asynchronous verification so concurrent calls cannot bypass it.

## Sampling and measurement

Every trial samples a fresh fair class (the low bit of one `crypto.getRandomValues` byte) and a fresh P-256 signing key (`new Channel()`, noble's `p256.keygen()`). Class zero signs the same public message twice with RFC 6979. Class one signs it twice with 32 independently sampled bytes of extra entropy (RFC 6979 section 3.6). No key, hidden class or entropy is returned or recorded before the game is scored; the result detail then names the class. Every deliberate run receives a new run identifier and fresh trials.

The chance success baseline is one half: a program that ignores the signatures, or looks at only one of them, wins about half of the games, because a single signature from a fresh key cannot be told apart between the classes without the key (RFC 6979 section 3.6 calls signatures with extra data indistinguishable from plain ECDSA signatures). The panel reports success, signed advantage `2 * success - 1`, and the shared runner's Wilson success interval with its transformed advantage interval. The browser control is the worked program with its second call replaced by the first signature (`second = first`); it wins exactly the class-zero games, so its success is Binomial(n, 1/2) / n.

The known program compares the two returned byte strings. Its class-zero answer is always right. In class one it fails only when the two nonces give the same low-s signature, k' = k or k' = n - k, a probability of about 2 / n (about 2^-255), so its predicted success is 1 in practice. The fixture independently verifies one deterministic signature and two randomized signatures through noble and WebCrypto; the kit reproduces all three with its own P-256 code (the randomized ones used 32 zero bytes and 32 one bytes of extra entropy).

## Python kit

`python/` plays the same game without packages. `labkit/p256.py` is P-256 ECDSA with RFC 6979 and optional extra entropy in plain Python, checked against RFC 6979 appendix A.2.5 and the fixture. `labkit/game.py` draws a fresh bit and key from `secrets` in every game and uses the page's limits and refusal texts (a unit test compares them). `run_game.py` runs the student's program in a separate Python process whose oracle has only `sign`, with the page's 4-second limit per game, the page's value conversion, and the page's rule that the first broken rule ends the game even when the program catches it.

## Source and claim boundary

RFC 6979 sections 1 and 3 define the deterministic path. FIPS 186-5 defines ECDSA signing and verification. Simmons’s DSA channel analysis motivates signer selection among valid signatures, while the origin and security-caveat papers keep the exercise scoped to a documented teaching channel rather than secrecy or undetectability.

The deterministic observer label now says the bit is a fixed property of that illustrative signature. The page also exposes noble and browser verification separately, so two rejections are not described as verifier disagreement. Deterministic signing removes this randomized-choice path only; the lab already states that it does not rule out channels in messages, keys, metadata, timing or outside behavior.

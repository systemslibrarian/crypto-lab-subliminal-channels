# Subliminal Channels Challenge contract

Research was completed in the hub’s `distinguish-2` batch before implementation. The five-source cap selected CL29764, CL17081, CL17417, CL11487 and CL21398. Crossref verified all five DOI records on 12 December 2026.

## Game

- Objective: distinguish RFC 6979 deterministic signing from signing with independent fresh extra entropy.
- Entry point: `def adversary(oracle) -> int:`.
- Return schema: Python integer `0` for deterministic signing or `1` for randomized signing. Python booleans follow the shared bit-runner convention and normalize to those two integers; every other value fails closed.
- Success event: the returned class equals the fresh fair hidden bit.
- Oracle: `sign(message)` accepts only `Fictional document: library board meeting at 14:00`, may be called at most twice, and returns an independent copy of a genuine 64-byte IEEE P1363 P-256/SHA-256 signature. Both the pinned noble implementation and native WebCrypto must accept each signature before it crosses the oracle boundary.
- Invalid calls: a different argument, a third call, a malformed or rejected signature, calls after completion, and calls after an earlier failure are rejected. Failures are sticky. The call budget is reserved before asynchronous verification so concurrent calls cannot bypass it.

## Sampling and measurement

Every trial samples a fresh fair class and a fresh P-256 signing key. Class zero signs the same public message twice with RFC 6979. Class one signs it twice with independently sampled fresh extra entropy. No key, hidden class or entropy is returned or recorded. Every deliberate run receives a new run identifier and fresh trials.

The chance success baseline is one half. The panel reports success, signed distinguishing advantage `2 * success - 1`, and the shared runner’s Wilson success interval with its transformed advantage interval. The constant-zero control is exactly one half over a paired fair prior.

The known program compares the two returned byte strings. Its deterministic classification is exact. In the randomized class, equality is a negligible signature-collision event rather than an impossible event, so its predicted success is one minus that negligible probability. The fixture independently verifies one deterministic signature and two fixed-entropy randomized signatures through noble and WebCrypto; it is deterministic test evidence, separate from production randomness.

## Source and claim boundary

RFC 6979 sections 1 and 3 define the deterministic path. FIPS 186-5 defines ECDSA signing and verification. Simmons’s DSA channel analysis motivates signer selection among valid signatures, while the origin and security-caveat papers keep the exercise scoped to a documented teaching channel rather than secrecy or undetectability.

The deterministic observer label now says the bit is a fixed property of that illustrative signature. The page also exposes noble and browser verification separately, so two rejections are not described as verifier disagreement. Deterministic signing removes this randomized-choice path only; the lab already states that it does not rule out channels in messages, keys, metadata, timing or outside behavior.

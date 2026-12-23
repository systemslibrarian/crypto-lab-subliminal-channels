# Subliminal Channels

**Status:** working interactive teaching implementation with automated checks. Passing CI or successful publication is not a formal security audit. GitHub Pages publication includes an explicit source-SHA check against served bytes.

## What It Is

A browser-only ECDSA P-256/SHA-256 signature experiment. A signer can select among independently valid signatures for the same synthetic document and encode one additional agreed-upon bit in the low bit of the real ECDSA `r` value. Signatures are verified using both Noble Curves and native WebCrypto; keys and messages stay local. Its Challenge lets students write Python to distinguish RFC 6979 signing from genuine signatures made with fresh extra entropy.

## Exhibits

1. **Encode a symbol:** choose 0 or 1; use fresh extra entropy to create real P-256 signatures until one encodes the selected bit, with a bounded attempt budget.
2. **Ordinary verification:** independently check the selected signature through a separate browser API and display actual IEEE P1363 `r` and `s` fields.
3. **Discover the extra signal:** read the agreed bit back from signature bytes even though standard verification does not inspect it.
4. **Deterministic comparison:** sign the identical message twice under RFC 6979 and compare byte-identical outputs, removing this particular choice channel.
5. **Tamper:** alter the message and require ordinary verification to fail, without claiming that a mathematically valid signature is free of covert signals.
6. **Challenge:** write `def adversary(oracle) -> int:` in Python, request at most two signatures on the exact public message and measure whether the program distinguishes deterministic from randomized signing.

## Challenge: tell RFC 6979 from fresh randomness

In every game the page makes a new P-256 key and flips a fair coin `b`. If `b = 0`, the signer uses RFC 6979: the nonce comes from the key and the message only. If `b = 1`, it mixes 32 fresh random bytes into the nonce of every signature (RFC 6979, section 3.6). Both signers make valid signatures.

- **Your program:** `def adversary(oracle) -> int:` in Python. `oracle.sign(MESSAGE)` returns one 64-byte signature (`r`, then `s`); `MESSAGE` is exactly `"Fictional document: library board meeting at 14:00"`. At most two calls per game.
- **Return:** `0` for RFC 6979 or `1` for fresh extra entropy. You win a game when the answer equals `b`.
- **Errors:** a third call, another message, another return value, an exception or more than 4 seconds ends the game as an error, never as a win or a loss, even when the program catches the error.
- **Predicted results:** a program that only guesses, or looks at one signature only, wins about 50% of the games. The worked answer asks twice and compares; it wins every game except with a probability of about 2^-255.
- **Take-home kit:** `python/` (downloaded from the panel as `subliminal-channels-python-kit.zip`) plays the same game with Python 3.10 or newer and no packages: `python3 run_game.py starters/distinguisher.py`. It makes fresh keys and signatures with its own P-256 code, checked against the RFC 6979 test vectors, and runs your program in a separate process whose oracle has only `sign`.

## When to Use It

A digital signature authenticates a message, but its validity check alone cannot establish whether the signer deliberately chose one of several valid encodings to convey extra information.

**Do not use:** This code with real keys, credentials, signatures, records or adversaries. The experiment isolates one mechanism; it is not a deployable cryptographic service.

## Live Demo

[Open Subliminal Channels](https://systemslibrarian.github.io/crypto-lab-subliminal-channels/). Publication is performed through GitHub Actions. The deploy job checks that the page serves the exact source commit before reporting a successful deployment. If this check fails, the public site must be treated as **unverified** even if an earlier artifact was published.

## What Can Go Wrong

This is an overtly documented, one-bit selection channel for teaching, **not encryption** and not a production covert-messaging design. Knowledge of the encoding rule reveals the symbol. Deterministic signing removes this particular random-signature choice, not all potential communication channels.

## Real-World Usage

RFC 6979 (deterministic ECDSA); FIPS 186-5 (digital signatures). Related: [ECDSA Forge](https://systemslibrarian.github.io/crypto-lab-ecdsa-forge/), [Schnorr Forge](https://systemslibrarian.github.io/crypto-lab-schnorr-forge/).

## How to Run Locally

Install with `npm ci`, run `npm test`, `npm run build`, and `npm run test:a11y` before using `npm run dev`. Browser tests serve a freshly rebuilt production artifact. The Challenge pins shared component release `2026.12.10.1`, package commit `b70969fc88ded0ca8c983a9d1874f720072fbbd8`, and Pyodide `314.0.8`; Pyodide is self-hosted and loaded only after Run. The dependency-free `python/` kit plays the same game with fresh keys and its own P-256 code, and the panel downloads it as `subliminal-channels-python-kit.zip`. Do not skip the accessibility or correctness gate.

## Build & Verify

The suite includes the RFC 6979 P-256/SHA-256 `sample` known-answer vector (including the normalized low-s value), deterministic repeatability, independent WebCrypto verification, chosen-bit encoding, invalid bit rejection, strict 64-byte signature encoding and altered-message rejection. Challenge tests pin the cross-runtime signature fixture, Python-kit behavior, fail-closed oracle contract, result lifecycle, runtime recovery, sharing, source-condition mutations and the Further reading list; the layout tests pin the exhibit strip and the order of the page. The accepted local gate is 28 Vitest checks, 23 native-Python checks, 6 maintenance controls, 13 production-browser checks and 29/29 killed Tier A source mutations. Changing the message, selected bit or synthetic key retires completed evidence, and a superseded signing operation cannot restore it. Playwright verifies the actual browser output and mobile accessibility.

The initial HTML/direct-entry JavaScript/CSS transfer measures 56,953 raw / 21,523 gzip bytes at baseline and 157,978 / 50,548 after the shared panel, an increase of 101,025 raw / 29,025 gzip bytes. The worker runner plus self-hosted Pyodide remains deferred until the first Run and measures 13,437,836 raw / 6,308,422 gzip bytes. The Python-kit ZIP is a separate 53,638-byte download.

CI runs Vitest and Playwright, checks the production build, and refuses deployment on failures. After the Pages publish step, a fresh HTTP GET must return `deployment.json` identifying the exact `GITHUB_SHA` and GitHub repository, and a second GET must return HTML containing the app mount. The hosted source SHA is **deployed build identity evidence**, not a cryptographic security proof. Full negative-claim and mutation-test compliance remains subject to independent review.

## Primary Sources

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Exhibit 1 — Channel question.** Gustavus J. Simmons, “The Prisoners’ Problem and the Subliminal Channel,” Advances in Cryptology, 1984, pp. 51–67. [doi:10.1007/978-1-4684-4730-9_5](https://doi.org/10.1007/978-1-4684-4730-9_5). Exhibit 1 — Channel question: The prisoners-and-warden model introduces a channel carried inside otherwise permitted authenticated communication.
- **Exhibit 1 — Channel question, Exhibit 4 — Boundaries and deterministic comparison.** Gustavus J. Simmons, “A Secure Subliminal Channel (?),” Advances in Cryptology — CRYPTO ’85, 1986, pp. 33–41. [doi:10.1007/3-540-39799-x_5](https://doi.org/10.1007/3-540-39799-x_5). Exhibit 1 — Channel question: The security caveats explain why a documented symbol channel is not automatically secret or undetectable. Exhibit 4 — Boundaries and deterministic comparison: The caveats keep the deterministic comparison scoped to this signer-choice mechanism rather than all possible channels.
- **Exhibit 2 — Signer selection, Challenge.** Gustavus J. Simmons, “Subliminal Communication is Easy Using the DSA,” Advances in Cryptology — EUROCRYPT ’93, 1994, pp. 218–232. [doi:10.1007/3-540-48285-7_18](https://doi.org/10.1007/3-540-48285-7_18). Exhibit 2 — Signer selection: The DSA construction distinguishes narrowband selection channels from higher-capacity channels controlled by the signer. Challenge: Shows that a DSA signer can hide information in its free choice of signature. This is the choice that RFC 6979 takes away.
- **Exhibit 2 — Signer selection.** Don B. Johnson, Alfred Menezes and Scott A. Vanstone, “The Elliptic Curve Digital Signature Algorithm (ECDSA),” International Journal of Information Security, vol. 1, no. 1, 2001, pp. 36–63. [doi:10.1007/s102070100002](https://doi.org/10.1007/s102070100002). Exhibit 2 — Signer selection: A journal paper on ECDSA, the signature scheme behind every signature in this lab. Each ECDSA signature uses a secret one-time number k, the nonce; a signer free to choose k can make many valid signatures for one document, and this exhibit’s signer selects among them.
- **Exhibit 2 — Signer selection, Exhibit 3 — Ordinary verification and observer, Challenge.** National Institute of Standards and Technology (US), “Digital Signature Standard (DSS),” FIPS 186-5, 2023. [doi:10.6028/NIST.FIPS.186-5](https://doi.org/10.6028/NIST.FIPS.186-5). Exhibit 2 — Signer selection: The ECDSA per-message secret, signing and verification procedures define the genuine signatures selected by this exhibit. Exhibit 3 — Ordinary verification and observer: The verification procedure checks signature validity for the message and public key, not the signer’s reason for selecting one valid encoding. Challenge: The standard that defines ECDSA. Both signers in this game make valid ECDSA signatures by its rules.
- **Exhibit 4 — Boundaries and deterministic comparison, Challenge.** T. Pornin, “Deterministic Usage of the Digital Signature Algorithm (DSA) and Elliptic Curve Digital Signature Algorithm (ECDSA),” RFC 6979, 2013. [doi:10.17487/RFC6979](https://doi.org/10.17487/RFC6979). Exhibit 4 — Boundaries and deterministic comparison: Sections one and three define deterministic nonce generation, explaining why identical key and message inputs repeat this signature. Challenge: Its section 3 makes the nonce k from the key and the message only (the b = 0 signer), and also shows how to add extra random data to k (the b = 1 signer).
- **Exhibit 2 — Signer selection, Challenge.** Giuseppe Ateniese, Bernardo Magri and Daniele Venturi, “Subversion-Resilient Signature Schemes,” Proceedings of the 22nd ACM SIGSAC Conference on Computer and Communications Security (CCS ’15), 2015, pp. 364–375. [doi:10.1145/2810103.2813635](https://doi.org/10.1145/2810103.2813635). Exhibit 2 — Signer selection: Shows that a broad class of randomized signature schemes is unavoidably insecure against subversion attacks, even if signing uses a single bit of randomness, and makes undetectability the attacker’s goal: even users who know the signing key should not notice. This exhibit’s openly documented one-bit choice among valid signatures shows the room that randomized signing leaves. Challenge: The paper also shows that schemes with unique signatures resist all attacks that meet a basic undetectability requirement. RFC 6979 removes the signer’s free choice of k, but ECDSA signatures are not unique, so equal signatures do not prove that a signer followed it.
- **Exhibit 4 — Boundaries and deterministic comparison.** Jens-Matthias Bohli and Rainer Steinwandt, “On Subliminal Channels in Deterministic Signature Schemes,” Information Security and Cryptology — ICISC 2004, 2005, pp. 182–194. [doi:10.1007/11496618_14](https://doi.org/10.1007/11496618_14). Exhibit 4 — Boundaries and deterministic comparison: A paper on subliminal channels in signature schemes that are deterministic, the question this exhibit leaves open: deterministic signing removes this lab’s random-signature choice, not every possible channel.

<!-- END GENERATED FURTHER READING -->

The list lives in `src/reading.json` and is written here and into the page by `npm run reading:write`; `docs/doi-verification.json` holds one bibliographic record per DOI.

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [ECDSA Forge](https://systemslibrarian.github.io/crypto-lab-ecdsa-forge/)
- [Schnorr Forge](https://systemslibrarian.github.io/crypto-lab-schnorr-forge/)
- [Covert Channel Studio](https://systemslibrarian.github.io/crypto-lab-covert-channel-studio/)
- [Commit Gate](https://systemslibrarian.github.io/crypto-lab-commit-gate/)

<!-- END GENERATED RELATED DEMOS -->

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

"""P-256 ECDSA with SHA-256 in plain Python, for this classroom game only.

The page signs with the noble library. This file lets the take-home kit make the
same kind of signatures without any package: a new key in every game, RFC 6979
signing, and RFC 6979 signing with extra random bytes (RFC 6979, section 3.6).

It is slow and not protected against timing measurements. Never use it for real
keys or real documents. tests/test_kit.py checks it against the published
RFC 6979 test vectors (appendix A.2.5) and against the lab's own fixture.
"""

import hashlib
import hmac
import secrets

# The curve y^2 = x^3 - 3x + b over GF(P) and its base point G of prime order N (FIPS 186-5, SP 800-186).
P = 0xFFFFFFFF00000001000000000000000000000000FFFFFFFFFFFFFFFFFFFFFFFF
A = P - 3
B = 0x5AC635D8AA3A93E7B3EBBD55769886BC651D06B0CC53B0F63BCE3C3E27D2604B
N = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551
G = (
    0x6B17D1F2E12C4247F8BCE6E563A440F277037D812DEB33A0F4A13945D898C296,
    0x4FE342E2FE1A7F9B8EE7EB4A7C0F9E162BCE33576B315ECECBB6406837BF51F5,
)
SIZE = 32  # bytes in one scalar or coordinate


# ─── points in Jacobian coordinates (X, Y, Z): x = X / Z^2, y = Y / Z^3 ──────

def _double(point):
    x, y, z = point
    if z == 0 or y == 0:
        return (0, 1, 0)
    yy = y * y % P
    s = 4 * x * yy % P
    m = 3 * (x - z * z) * (x + z * z) % P  # a = -3
    x3 = (m * m - 2 * s) % P
    y3 = (m * (s - x3) - 8 * yy * yy) % P
    z3 = 2 * y * z % P
    return (x3, y3, z3)


def _add(first, second):
    x1, y1, z1 = first
    x2, y2, z2 = second
    if z1 == 0:
        return second
    if z2 == 0:
        return first
    z1z1 = z1 * z1 % P
    z2z2 = z2 * z2 % P
    u1 = x1 * z2z2 % P
    u2 = x2 * z1z1 % P
    s1 = y1 * z2 * z2z2 % P
    s2 = y2 * z1 * z1z1 % P
    if u1 == u2:
        return _double(first) if s1 == s2 else (0, 1, 0)
    h = (u2 - u1) % P
    r = (s2 - s1) % P
    hh = h * h % P
    hhh = h * hh % P
    v = u1 * hh % P
    x3 = (r * r - hhh - 2 * v) % P
    y3 = (r * (v - x3) - s1 * hhh) % P
    z3 = h * z1 * z2 % P
    return (x3, y3, z3)


def _affine(point):
    x, y, z = point
    if z == 0:
        return None
    zi = pow(z, -1, P)
    zi2 = zi * zi % P
    return (x * zi2 % P, y * zi2 * zi % P)


def _multiply(scalar, point):
    """scalar * point, with a 4-bit window. Not constant time."""
    jacobian = (point[0], point[1], 1)
    table = [(0, 1, 0), jacobian]
    for _ in range(14):
        table.append(_add(table[-1], jacobian))
    result = (0, 1, 0)
    for shift in range(252, -1, -4):
        for _ in range(4):
            result = _double(result)
        digit = (scalar >> shift) & 15
        if digit:
            result = _add(result, table[digit])
    return result


def on_curve(point):
    x, y = point
    return 0 <= x < P and 0 <= y < P and (y * y - (x * x * x + A * x + B)) % P == 0


# ─── keys ─────────────────────────────────────────────────────────────────────

def new_secret_key():
    """A fresh private key d, 1 <= d < N, from the operating system's secure random source."""
    return 1 + secrets.randbelow(N - 1)


def public_key(secret):
    """The uncompressed 65-byte public key 04 || x || y."""
    x, y = _affine(_multiply(secret, G))
    return b"\x04" + x.to_bytes(SIZE, "big") + y.to_bytes(SIZE, "big")


def _parse_public_key(data):
    if not isinstance(data, bytes) or len(data) != 1 + 2 * SIZE or data[0] != 4:
        raise ValueError("A P-256 public key here is 65 bytes: 04, then x, then y.")
    point = (int.from_bytes(data[1:1 + SIZE], "big"), int.from_bytes(data[1 + SIZE:], "big"))
    if not on_curve(point):
        raise ValueError("The public key is not a point on P-256.")
    return point


# ─── RFC 6979 nonce and ECDSA signing ─────────────────────────────────────────

def _digest_int(message):
    """bits2int(SHA-256(message)) mod N. For P-256 the hash and the order are both 256 bits."""
    return int.from_bytes(hashlib.sha256(message).digest(), "big") % N


def _nonces(secret, digest, extra=b""):
    """The candidate nonces k of RFC 6979 section 3.2, with optional additional data k' (section 3.6)."""
    seed = secret.to_bytes(SIZE, "big") + digest.to_bytes(SIZE, "big") + extra
    v = b"\x01" * SIZE
    k = b"\x00" * SIZE
    k = hmac.new(k, v + b"\x00" + seed, hashlib.sha256).digest()
    v = hmac.new(k, v, hashlib.sha256).digest()
    k = hmac.new(k, v + b"\x01" + seed, hashlib.sha256).digest()
    v = hmac.new(k, v, hashlib.sha256).digest()
    while True:
        v = hmac.new(k, v, hashlib.sha256).digest()
        candidate = int.from_bytes(v, "big")
        if 1 <= candidate < N:
            yield candidate
        k = hmac.new(k, v + b"\x00", hashlib.sha256).digest()
        v = hmac.new(k, v, hashlib.sha256).digest()


def sign(message, secret, extra_entropy=None):
    """One ECDSA P-256/SHA-256 signature as 64 bytes r || s, with low s (s <= N/2).

    Without extra_entropy this is RFC 6979: the same key and message always give the
    same signature. With extra_entropy (bytes) the nonce also depends on those bytes,
    as the lab's noble signer does with its extraEntropy option.
    """
    if not isinstance(message, bytes):
        raise TypeError("sign needs the message as bytes.")
    if not 1 <= secret < N:
        raise ValueError("The private key must be from 1 to N - 1.")
    extra = b"" if extra_entropy is None else bytes(extra_entropy)
    digest = _digest_int(message)
    for k in _nonces(secret, digest, extra):
        x, _ = _affine(_multiply(k, G))
        r = x % N
        if r == 0:
            continue
        s = pow(k, -1, N) * (digest + r * secret) % N
        if s == 0:
            continue
        if s > N // 2:
            s = N - s
        return r.to_bytes(SIZE, "big") + s.to_bytes(SIZE, "big")


def verify(signature, message, public):
    """True when the 64-byte signature r || s is valid for message and the 65-byte public key."""
    if not isinstance(signature, bytes) or len(signature) != 2 * SIZE or not isinstance(message, bytes):
        return False
    r = int.from_bytes(signature[:SIZE], "big")
    s = int.from_bytes(signature[SIZE:], "big")
    if not (1 <= r < N and 1 <= s < N):
        return False
    try:
        point = _parse_public_key(public)
    except ValueError:
        return False
    w = pow(s, -1, N)
    total = _add(_multiply(_digest_int(message) * w % N, G), _multiply(r * w % N, point))
    result = _affine(total)
    return result is not None and result[0] % N == r

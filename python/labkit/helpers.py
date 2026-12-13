"""Byte helpers shared with the browser Challenge."""

__all__ = ["hex", "xor", "blocks", "concat", "equal", "complement", "fill"]


def hex(text):
    if not isinstance(text, str):
        raise TypeError("hex: pass hexadecimal text.")
    return bytes.fromhex(text)


def _as_bytes(value, helper):
    if isinstance(value, (bytes, bytearray, memoryview)):
        return bytes(value)
    if isinstance(value, (list, tuple)) and all(type(item) is int and 0 <= item <= 255 for item in value):
        return bytes(value)
    raise TypeError(f"{helper}: expected bytes or a list of byte values.")


def xor(*parts):
    if len(parts) < 2:
        raise TypeError("xor: give at least two byte strings.")
    arrays = [_as_bytes(part, "xor") for part in parts]
    if any(len(array) != len(arrays[0]) for array in arrays):
        raise ValueError("xor: all inputs must have the same length.")
    return bytes(__import__('functools').reduce(lambda left, right: left ^ right, (array[index] for array in arrays), 0) for index in range(len(arrays[0])))


def blocks(data, size=16):
    raw = _as_bytes(data, "blocks")
    if type(size) is not int or size < 1 or len(raw) % size:
        raise ValueError("blocks: use a positive size that divides the input.")
    return [raw[index:index + size] for index in range(0, len(raw), size)]


def concat(*parts):
    return b"".join(_as_bytes(part, "concat") for part in parts)


def equal(left, right):
    return _as_bytes(left, "equal") == _as_bytes(right, "equal")


def complement(data):
    return bytes(value ^ 0xFF for value in _as_bytes(data, "complement"))


def fill(length, value=0):
    if type(length) is not int or not 0 <= length <= 4096 or type(value) is not int or not 0 <= value <= 255:
        raise ValueError("fill: length and byte value are out of range.")
    return bytes([value]) * length

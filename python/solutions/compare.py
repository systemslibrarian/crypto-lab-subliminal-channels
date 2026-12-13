MESSAGE = "Fictional document: library board meeting at 14:00"

from labkit.helpers import equal


def adversary(oracle) -> int:
    first = oracle.sign(MESSAGE)
    second = oracle.sign(MESSAGE)
    return 0 if equal(first, second) else 1

MESSAGE = "Fictional document: library board meeting at 14:00"


def adversary(oracle) -> int:
    first = oracle.sign(MESSAGE)
    second = oracle.sign(MESSAGE)
    # TODO: guess deterministic signing (0) or randomized signing (1).
    _ = (first, second)
    return 0

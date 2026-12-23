MESSAGE = "Fictional document: library board meeting at 14:00"

def adversary(oracle) -> int:
    # Ask the signer to sign the same message twice.
    first = oracle.sign(MESSAGE)
    second = oracle.sign(MESSAGE)
    # RFC 6979 makes the nonce from the key and the message only,
    # so it returns the same 64 bytes twice. Fresh extra entropy
    # gives a new nonce, and so a different signature, every time.
    return 0 if first == second else 1

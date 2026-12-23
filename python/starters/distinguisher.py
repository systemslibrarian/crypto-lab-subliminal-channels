MESSAGE = "Fictional document: library board meeting at 14:00"

def adversary(oracle) -> int:
    signature = oracle.sign(MESSAGE)  # 64 bytes: r, then s
    r, s = signature[:32], signature[32:]
    print("r =", r.hex())
    print("s =", s.hex())
    # TODO: decide which signer made the signatures in this game.
    # You may call oracle.sign(MESSAGE) one more time.
    # Return 0 for RFC 6979 or 1 for fresh extra entropy.
    return 0

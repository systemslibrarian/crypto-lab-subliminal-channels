"""Home-practice entry point for the Subliminal Channels Challenge."""

from labkit.game import SubliminalGame


def create_game(bit=None):
    return SubliminalGame(bit=bit)

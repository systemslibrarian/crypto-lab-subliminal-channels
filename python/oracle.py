"""The games that run_game.py plays. There is one exercise, as on the page."""

from labkit.game import GameError, SigningGame

EXERCISES = ("repeat-or-random",)


def create_game(exercise="repeat-or-random", **options):
    """A fresh game: a new P-256 key and a new fair bit b."""
    if exercise not in EXERCISES:
        raise GameError(f"Unknown exercise {exercise!r}. This kit has: {', '.join(EXERCISES)}.")
    return SigningGame(**options)

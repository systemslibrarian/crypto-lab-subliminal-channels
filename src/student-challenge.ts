import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import { CHALLENGE_CALL_LIMIT, CHALLENGE_ENTROPY_BYTES, CHALLENGE_MESSAGE, createSubliminalChallenge } from './subliminal-challenge.ts';
import { withReading } from './reading.ts';

export const STARTER = `MESSAGE = ${JSON.stringify(CHALLENGE_MESSAGE)}

def adversary(oracle) -> int:
    signature = oracle.sign(MESSAGE)  # 64 bytes: r, then s
    r, s = signature[:32], signature[32:]
    print("r =", r.hex())
    print("s =", s.hex())
    # TODO: decide which signer made the signatures in this game.
    # You may call oracle.sign(MESSAGE) one more time.
    # Return 0 for RFC 6979 or 1 for fresh extra entropy.
    return 0
`;

export const SOLUTION = `MESSAGE = ${JSON.stringify(CHALLENGE_MESSAGE)}

def adversary(oracle) -> int:
    # Ask the signer to sign the same message twice.
    first = oracle.sign(MESSAGE)
    second = oracle.sign(MESSAGE)
    # RFC 6979 makes the nonce from the key and the message only,
    # so it returns the same 64 bytes twice. Fresh extra entropy
    # gives a new nonce, and so a different signature, every time.
    return 0 if first == second else 1
`;

const jsStarter = `async function attack(oracle) {
  const first = await oracle.sign(${JSON.stringify(CHALLENGE_MESSAGE)});
  const second = await oracle.sign(${JSON.stringify(CHALLENGE_MESSAGE)});
  void first; void second;
  return 0;
}`;

const exercises: StudentExercise<0 | 1>[] = [{
  id: 'repeat-or-random',
  label: 'Deterministic or randomized signer',
  description: 'Ask for signatures on the public message. Then decide which of the two signers made them.',
  inputHint: `Each game makes a new P-256 key and flips a fair coin b. If b = 0, the signer uses RFC 6979. If b = 1, it mixes ${CHALLENGE_ENTROPY_BYTES} new random bytes into the nonce of every signature.`,
  apiHint: `oracle.sign(MESSAGE) returns one valid signature: a Uint8Array of 64 bytes, r then s. You may call it at most ${CHALLENGE_CALL_LIMIT} times. Return 0 for RFC 6979 or 1 for fresh extra entropy.`,
  metric: {
    kind: 'distinguishing',
    explanation: 'Success rate: the share of games in which your answer equals b. Signed advantage: 2 × success rate − 1. A program that only guesses wins about half of the games, so its advantage is near 0.',
  },
  card: withReading('challenge', {
    construction: 'Real ECDSA signatures on the curve P-256 with SHA-256, made by the lab’s noble library. Each signature is 64 bytes: r, then s. Before your program gets a signature, noble and the browser’s WebCrypto both check that it is valid.',
    game: `A new key and a fair coin b in every game. b = 0: the signer uses RFC 6979 (no randomness). b = 1: the signer mixes ${CHALLENGE_ENTROPY_BYTES} fresh random bytes into the nonce of every signature (RFC 6979, section 3.6).`,
    budget: `At most ${CHALLENGE_CALL_LIMIT} calls of oracle.sign(MESSAGE), always with exactly this message. A third call or another message ends the game as an error.`,
    predict: 'If the RFC 6979 signer signs the same message twice with the same key, what do you get? And the other signer? Which success rate do you expect?',
  }),
  starter: jsStarter,
  python: { starter: STARTER, apiHint: `def adversary(oracle) -> int: oracle.sign(MESSAGE) returns 64 bytes (r, then s). Call it at most ${CHALLENGE_CALL_LIMIT} times, then return 0 (RFC 6979) or 1 (fresh extra entropy).` },
  worked: {
    source: jsStarter,
    pythonSource: SOLUTION,
    title: 'Ask twice and compare',
    prediction: 'Success rate 100% in practice. A b = 1 game is lost only if the two random nonces give the same signature. That chance is about 2^-255, so in practice it never happens.',
    explanation: 'RFC 6979 makes the nonce k from the private key and the message only (section 3.2). The same key and the same message give the same k, and so the same signature, byte for byte. With fresh extra entropy every signature gets a new k, so the two signatures differ. Both signers make valid signatures, so an ordinary verifier accepts both. The same test also finds a signer that picks a new signature every time, like the signer above: ask twice for the same message and compare. Equal signatures do not prove that a signer follows RFC 6979, because a signer could also keep one chosen signature and send it again. The test also does not find other hidden channels, for example in the message, the key, timing or metadata.',
  },
  createGame: () => createSubliminalChallenge(),
}];

export function mountSubliminalChallenge(panel: HTMLElement): { dispose(): void } {
  const section = document.createElement('section');
  section.id = 'challenge';
  section.className = 'student-workspace';
  section.setAttribute('aria-label', 'Challenge');
  panel.append(section);
  return mountStudentWorkspace(section, {
    exercises,
    kind: 'Distinguish',
    level: 'Advanced',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Find out whether a signer uses RFC 6979 or fresh randomness, from at most two of its signatures.',
    intro: 'Above, the signer chose one of many valid signatures for the same document, and so sent an extra bit. A signer that follows RFC 6979 has no such choice. In each game your program talks to a new signer that works in one of two ways. Both ways make valid signatures, so the verifier accepts all of them. Your program must find out which way this signer works.',
    rules: `Each game makes a new P-256 key and flips a fair coin b. Your program may call oracle.sign(MESSAGE) at most ${CHALLENGE_CALL_LIMIT} times, always with the same public message, and must return 0 or 1. The key, b and the random bytes stay in the page. A third call, another message, a wrong return value, an error or more than 4 seconds ends the game as an error. An error is never counted as a win or a loss.`,
    worlds: [
      { label: 'b = 0', title: 'RFC 6979', description: 'Every ECDSA signature uses a secret one-time number k, called the nonce. This signer makes k from the private key and the message only. It uses no randomness.' },
      { label: 'b = 1', title: 'Fresh extra entropy', description: `The signer mixes ${CHALLENGE_ENTROPY_BYTES} new random bytes into the nonce k of every signature, as RFC 6979 section 3.6 allows.` },
    ],
    runtimeHint: 'The page signs with the lab’s noble P-256 code and checks every signature with WebCrypto. Your Python runs in a separate worker. It never sees the key, b or the random bytes.',
    traceHint: 'After each game the page shows your answer and the real b. The list of calls shows only the message and the size of each signature, never the key or the random bytes.',
    languages: ['python'],
    defaultTrials: 20,
    maxTrials: 200,
    pythonKit: { href: 'subliminal-channels-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'subliminal-channels-signing-mode-experiment.json',
  });
}

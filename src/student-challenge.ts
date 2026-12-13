import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import { CHALLENGE_MESSAGE, createSubliminalChallenge } from './subliminal-challenge.ts';
import { withReading } from './reading.ts';

export const STARTER = `MESSAGE = ${JSON.stringify(CHALLENGE_MESSAGE)}

def adversary(oracle) -> int:
    first = oracle.sign(MESSAGE)
    second = oracle.sign(MESSAGE)
    # TODO: guess deterministic signing (0) or randomized signing (1).
    _ = (first, second)
    return 0
`;

export const SOLUTION = `MESSAGE = ${JSON.stringify(CHALLENGE_MESSAGE)}

def adversary(oracle) -> int:
    first = oracle.sign(MESSAGE)
    second = oracle.sign(MESSAGE)
    return 0 if equal(first, second) else 1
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
  description: 'Request two genuine signatures on the same public fictional message and classify the signer mode.',
  inputHint: 'Every trial samples a fresh P-256 key and fair class. Class zero uses RFC 6979 twice; class one uses independent fresh extra entropy for each signature.',
  apiHint: 'sign(message) accepts the exact public fictional message at most twice and returns copied 64-byte P1363 signatures. Return 0 for deterministic or 1 for randomized.',
  metric: {
    kind: 'distinguishing',
    explanation: 'Success is the fraction of correct mode guesses; signed advantage is twice that rate minus one. One or no signature leaves an exact half baseline under the fair prior.',
  },
  card: withReading('challenge', {
    construction: 'Real P-256/SHA-256 signatures from the lab’s pinned noble implementation, accepted by noble and WebCrypto',
    game: 'Distinguish two RFC 6979 outputs from two outputs produced with independent fresh extra entropy on the same key and message.',
    budget: 'At most two sign(message) calls. A different message, a third call, invalid output and post-close calls fail closed.',
    predict: 'The deterministic pair is exactly equal. The randomized pair differs except for a negligible signature collision, so the known program succeeds with probability one minus that negligible event.',
  }),
  starter: jsStarter,
  python: { starter: STARTER, apiHint: 'def adversary(oracle) -> int compares at most two copied signature byte strings and returns exact integer 0 or 1.' },
  worked: {
    source: jsStarter,
    pythonSource: SOLUTION,
    title: 'Compare the two genuine signature encodings',
    prediction: 'Success one minus a negligible randomized-signature collision probability; signed advantage correspondingly near one.',
    explanation: 'RFC 6979 repeats the nonce and signature for identical inputs. Independent extra entropy changes the candidate signature with overwhelming probability without changing ordinary validity.',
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
    level: 'Intermediate',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Distinguish deterministic signing from a genuine randomized signer by measuring repeated outputs.',
    intro: 'A verifier can accept two signatures on the same document even when the signer had a choice among valid outputs. Your program receives at most two real signatures and decides whether the signing path was deterministic or used fresh randomness. The result isolates one signer-choice channel; it does not claim every unequal signature carries a deliberate message.',
    rules: 'Every trial samples a fair hidden mode and fresh P-256 key. The randomized mode uses independent fresh extra entropy on each call. Both implementations verify every returned signature before it crosses the oracle boundary. Invalid calls, wrong return types, exceptions and timeouts fail closed.',
    worlds: [
      { label: 'b = 0', title: 'RFC 6979', description: 'Same key and public message produce the same canonical signature twice.' },
      { label: 'b = 1', title: 'Fresh extra entropy', description: 'The same key and public message produce independently randomized genuine signatures.' },
    ],
    runtimeHint: 'The browser signs with the lab’s pinned noble P-256 implementation and cross-checks every output with native WebCrypto. Python runs in a dedicated worker with an external deadline.',
    traceHint: 'The trace records only the public message and signature lengths. It never stores the hidden mode, signing key or entropy.',
    languages: ['python'],
    defaultTrials: 20,
    maxTrials: 200,
    pythonKit: { href: 'subliminal-channels-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'subliminal-channels-signing-mode-experiment.json',
  });
}

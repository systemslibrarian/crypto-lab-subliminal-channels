import type { StudentGame, StudentQuery, WireValue } from 'crypto-lab-hidden-bit/experiments';
import { p256 } from '@noble/curves/nist.js';
import { Channel, enc } from './ecdsa/channel.ts';

export type Bit = 0 | 1;
export const CHALLENGE_MESSAGE = 'Fictional document: library board meeting at 14:00';
/** sign() may be called at most this many times in one game. */
export const CHALLENGE_CALL_LIMIT = 2;
/** Fresh random bytes that the b = 1 signer (Channel.randomized) mixes into every nonce. */
export const CHALLENGE_ENTROPY_BYTES = 32;
export const WORLD_NAMES = ['RFC 6979', 'fresh extra entropy'] as const;
/** The refusal texts; python/labkit/game.py uses the same words. */
export const CHALLENGE_TEXT = {
  wrongMessage: 'sign expects the exact public fictional message.',
  tooManyCalls: 'sign may be called at most twice.',
  notVerified: 'A Challenge signature failed an independent verifier.',
  answer: 'Return exactly the number 0 or 1.',
  closed: 'This game is already closed.',
} as const;

export interface SubliminalChallengeFixture {
  readonly bit: Bit;
  readonly publicKey: Uint8Array;
  readonly message: string;
  readonly signatures: readonly [Uint8Array, Uint8Array];
}

export interface SigningSource {
  readonly publicKey: Uint8Array;
  deterministic(message: string): Uint8Array;
  randomized(message: string): Uint8Array;
  nobleVerify(signature: Uint8Array, message: string): boolean;
  crossVerify(signature: Uint8Array, message: string): Promise<boolean>;
  dispose?(): void;
}

export interface SubliminalChallengePlatform {
  randomBytes(length: number): Uint8Array;
  createSource(): SigningSource;
}

const webPlatform: SubliminalChallengePlatform = {
  randomBytes: (length) => crypto.getRandomValues(new Uint8Array(length)),
  createSource: () => new Channel(),
};

function freshBit(platform: SubliminalChallengePlatform): Bit {
  const sample = platform.randomBytes(1);
  if (!(sample instanceof Uint8Array) || sample.length !== 1) {
    throw new Error('Random source returned an invalid hidden-bit sample.');
  }
  return (sample[0]! & 1) as Bit;
}

function checkedSignature(signature: Uint8Array, publicKey: Uint8Array, message: string): Uint8Array {
  if (!(signature instanceof Uint8Array) || signature.length !== 64) {
    throw new TypeError('Challenge signatures must use canonical 64-byte P1363 encoding.');
  }
  if (!p256.verify(signature, enc.encode(message), publicKey)) {
    throw new Error('Challenge signature did not pass the P-256 verifier.');
  }
  return signature.slice();
}

function fixtureSource(fixture: SubliminalChallengeFixture): SigningSource {
  if (fixture.bit !== 0 && fixture.bit !== 1) throw new TypeError('Challenge bit must be zero or one.');
  if (fixture.message !== CHALLENGE_MESSAGE) throw new TypeError('Challenge fixture uses the wrong public message.');
  if (!(fixture.publicKey instanceof Uint8Array) || fixture.publicKey.length !== 65) {
    throw new TypeError('Challenge fixture needs one uncompressed P-256 public key.');
  }
  const signatures = fixture.signatures.map((signature) => checkedSignature(signature, fixture.publicKey, fixture.message)) as [Uint8Array, Uint8Array];
  if (fixture.bit === 0 && signatures[0].some((value, index) => value !== signatures[1][index])) {
    throw new Error('Deterministic fixture signatures must be identical.');
  }
  if (fixture.bit === 1 && signatures[0].every((value, index) => value === signatures[1][index])) {
    throw new Error('Randomized fixture signatures must be distinct.');
  }
  let deterministicCall = 0;
  let randomizedCall = 0;
  return {
    publicKey: fixture.publicKey.slice(),
    deterministic: () => signatures[Math.min(deterministicCall++, 1)]!.slice(),
    randomized: () => signatures[Math.min(randomizedCall++, 1)]!.slice(),
    nobleVerify: (signature, message) => p256.verify(signature, enc.encode(message), fixture.publicKey),
    crossVerify: async (signature, message) => p256.verify(signature, enc.encode(message), fixture.publicKey),
    dispose: () => signatures.forEach((signature) => signature.fill(0)),
  };
}

export function createSubliminalChallenge(
  fixture?: SubliminalChallengeFixture,
  platform: SubliminalChallengePlatform = webPlatform,
): StudentGame<Bit> {
  const bit = fixture?.bit ?? freshBit(platform);
  const source = fixture ? fixtureSource(fixture) : platform.createSource();
  const transcript: StudentQuery[] = [];
  let calls = 0;
  let closed = false;
  let failure: Error | undefined;

  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error('The oracle failed.');
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error(CHALLENGE_TEXT.closed);
  };
  const parseResult = (raw: unknown): Bit => {
    checkOpen();
    if (raw !== 0 && raw !== 1) return fail(new TypeError(CHALLENGE_TEXT.answer));
    return raw;
  };

  return {
    oracles: Object.freeze({
      sign: async (raw: unknown): Promise<WireValue> => {
        checkOpen();
        if (typeof raw !== 'string' || raw !== CHALLENGE_MESSAGE) {
          return fail(new TypeError(CHALLENGE_TEXT.wrongMessage));
        }
        if (calls >= CHALLENGE_CALL_LIMIT) return fail(new RangeError(CHALLENGE_TEXT.tooManyCalls));
        calls += 1;
        const signature = bit === 0 ? source.deterministic(raw) : source.randomized(raw);
        const noble = source.nobleVerify(signature, raw);
        const browser = await source.crossVerify(signature, raw);
        if (!noble || !browser) return fail(new Error(CHALLENGE_TEXT.notVerified));
        transcript.push({ method: 'sign', input: 'the public message', output: 'one valid 64-byte signature (r, then s)' });
        return signature.slice();
      },
    }),
    parseResult,
    finish: (answer: Bit) => {
      const guess = parseResult(answer);
      closed = true;
      const won = guess === bit;
      return {
        won,
        title: won ? 'Correct signing mode' : 'Incorrect signing mode',
        detail: `You answered ${guess}. This game used b = ${bit} (${WORLD_NAMES[bit]}).`,
        queries: transcript.map((entry) => ({ ...entry })),
        distinguishing: { bit, guess },
        record: { construction: 'P-256/SHA-256 P1363 signatures', message: CHALLENGE_MESSAGE, calls },
      };
    },
    dispose: () => {
      closed = true;
      source.dispose?.();
    },
  };
}

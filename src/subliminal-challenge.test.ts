import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { p256 } from '@noble/curves/nist.js';
import { Channel, enc } from './ecdsa/channel.ts';
import {
  CHALLENGE_MESSAGE,
  createSubliminalChallenge,
  type Bit,
  type SubliminalChallengeFixture,
  type SubliminalChallengePlatform,
} from './subliminal-challenge.ts';

interface Vectors {
  public_key_hex: string;
  message: string;
  deterministic_signature_hex: string;
  randomized_signature_hex: [string, string];
}

const vectors = JSON.parse(readFileSync('python/fixtures/vectors.json', 'utf8')) as Vectors;
const fromHex = (value: string): Uint8Array => Uint8Array.from(value.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
const publicKey = fromHex(vectors.public_key_hex);
const deterministic = fromHex(vectors.deterministic_signature_hex);
const randomized = vectors.randomized_signature_hex.map(fromHex) as [Uint8Array, Uint8Array];

function fixture(bit: Bit): SubliminalChallengeFixture {
  return {
    bit,
    publicKey,
    message: vectors.message,
    signatures: bit === 0 ? [deterministic, deterministic] : randomized,
  };
}

async function signPair(bit: Bit): Promise<[Uint8Array, Uint8Array]> {
  const game = createSubliminalChallenge(fixture(bit));
  return [
    await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array,
    await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array,
  ];
}

describe('Subliminal Channels Challenge contract', () => {
  it('reproduces the frozen P1363 fixture and verifies every signature independently', async () => {
    expect(vectors.message).toBe(CHALLENGE_MESSAGE);
    for (const signature of [deterministic, ...randomized]) {
      expect(signature).toHaveLength(64);
      expect(p256.verify(signature, enc.encode(vectors.message), publicKey)).toBe(true);
      const browserKey = await crypto.subtle.importKey('raw', publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      await expect(crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, browserKey, signature, enc.encode(vectors.message))).resolves.toBe(true);
    }
  });

  it('known comparison is exact on deterministic fixtures and distinct randomized fixtures', async () => {
    for (const bit of [0, 1] as const) {
      const game = createSubliminalChallenge(fixture(bit));
      const [first, second] = await Promise.all([
        game.oracles.sign(CHALLENGE_MESSAGE),
        game.oracles.sign(CHALLENGE_MESSAGE),
      ]) as [Uint8Array, Uint8Array];
      const guess = first.every((value, index) => value === second[index]) ? 0 : 1;
      expect((await game.finish(guess)).won).toBe(true);
    }
  });

  it('uses a fresh real signer and exposes genuine verified signatures in both modes', async () => {
    for (const bit of [0, 1] as const) {
      const platform: SubliminalChallengePlatform = { randomBytes: () => Uint8Array.of(bit), createSource: () => new Channel() };
      const game = createSubliminalChallenge(undefined, platform);
      const first = await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array;
      const second = await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array;
      expect(first).toHaveLength(64);
      expect(second).toHaveLength(64);
      expect(first.every((value, index) => value === second[index])).toBe(bit === 0);
      expect((await game.finish(bit)).won).toBe(true);
    }
  });

  it('constant control is exactly one half on a paired fair prior', async () => {
    let wins = 0;
    for (const bit of [0, 1] as const) {
      const game = createSubliminalChallenge(fixture(bit));
      wins += Number((await game.finish(0)).won);
    }
    expect(wins).toBe(1);
  });

  it('scores exact integer guesses and returns independent signature copies', async () => {
    const game = createSubliminalChallenge(fixture(0));
    const signature = await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array;
    signature.fill(0);
    const second = await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array;
    expect(second).toEqual(deterministic);
    const result = await game.finish(0);
    expect(result.won).toBe(true);
    expect(result.record).not.toHaveProperty('bit');
    expect(result.record).not.toHaveProperty('privateKey');
    expect(result.record).not.toHaveProperty('entropy');
  });

  it('reserves the two-call budget before asynchronous verification', async () => {
    const game = createSubliminalChallenge(fixture(1));
    const settled = await Promise.allSettled([
      game.oracles.sign(CHALLENGE_MESSAGE),
      game.oracles.sign(CHALLENGE_MESSAGE),
      game.oracles.sign(CHALLENGE_MESSAGE),
    ]);
    expect(settled.filter((entry) => entry.status === 'fulfilled')).toHaveLength(2);
    expect(settled.filter((entry) => entry.status === 'rejected')).toHaveLength(1);
    expect((settled.find((entry) => entry.status === 'rejected') as PromiseRejectedResult).reason.message).toContain('at most twice');
  });

  it('requires both independent verifiers before returning a signature', async () => {
    const source = (noble: boolean, browser: boolean) => ({
      publicKey,
      deterministic: () => deterministic.slice(),
      randomized: () => randomized[0].slice(),
      nobleVerify: () => noble,
      crossVerify: async () => browser,
    });
    for (const [noble, browser] of [[false, true], [true, false]] as const) {
      const platform: SubliminalChallengePlatform = {
        randomBytes: () => Uint8Array.of(0),
        createSource: () => source(noble, browser),
      };
      const game = createSubliminalChallenge(undefined, platform);
      await expect(game.oracles.sign(CHALLENGE_MESSAGE)).rejects.toThrow('independent verifier');
    }
  });

  it('fails closed on message changes, a third call and sticky failures', async () => {
    const changed = createSubliminalChallenge(fixture(0));
    await expect(changed.oracles.sign('different')).rejects.toThrow('exact public fictional message');
    await expect(changed.oracles.sign(CHALLENGE_MESSAGE)).rejects.toThrow('exact public fictional message');
    const repeat = createSubliminalChallenge(fixture(1));
    await repeat.oracles.sign(CHALLENGE_MESSAGE);
    await repeat.oracles.sign(CHALLENGE_MESSAGE);
    await expect(repeat.oracles.sign(CHALLENGE_MESSAGE)).rejects.toThrow('at most twice');
    expect(() => repeat.finish(1)).toThrow('at most twice');
  });

  it('rejects wrong return types, malformed fixtures and post-close calls', async () => {
    const wrong = createSubliminalChallenge(fixture(0));
    expect(() => wrong.parseResult(true)).toThrow('exactly integer 0 or 1');
    const two = createSubliminalChallenge(fixture(0));
    expect(() => two.parseResult(2)).toThrow('exactly integer 0 or 1');
    expect(() => createSubliminalChallenge({ ...fixture(0), signatures: [deterministic.slice(1), deterministic] })).toThrow('64-byte');
    expect(() => createSubliminalChallenge({ ...fixture(0), signatures: randomized })).toThrow('must be identical');
    const corrupted = deterministic.slice();
    corrupted[0] ^= 1;
    expect(() => createSubliminalChallenge({ ...fixture(0), signatures: [corrupted, corrupted] })).toThrow('did not pass');
    expect(() => createSubliminalChallenge({ ...fixture(0), bit: 1 })).toThrow('must be distinct');
    const closed = createSubliminalChallenge(fixture(0));
    await closed.finish(0);
    await expect(closed.oracles.sign(CHALLENGE_MESSAGE)).rejects.toThrow('already closed');
  });

  it('disposal erases only retained copies and leaves fixture data unchanged', async () => {
    const source = deterministic.slice();
    const game = createSubliminalChallenge({ ...fixture(0), signatures: [source, source] });
    const returned = await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array;
    game.dispose?.();
    expect(source).toEqual(deterministic);
    expect(returned).toEqual(deterministic);
    await expect(game.oracles.sign(CHALLENGE_MESSAGE)).rejects.toThrow('already closed');
  });
});

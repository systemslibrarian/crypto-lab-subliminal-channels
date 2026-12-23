import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { p256 } from '@noble/curves/nist.js';
import { Channel, enc } from './ecdsa/channel.ts';
import {
  CHALLENGE_CALL_LIMIT,
  CHALLENGE_ENTROPY_BYTES,
  CHALLENGE_MESSAGE,
  CHALLENGE_TEXT,
  WORLD_NAMES,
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
    expect(() => wrong.parseResult(true)).toThrow('exactly the number 0 or 1');
    const two = createSubliminalChallenge(fixture(0));
    expect(() => two.parseResult(2)).toThrow('exactly the number 0 or 1');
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

  it('draws the hidden bit from crypto.getRandomValues and keeps only its low bit', async () => {
    const real = crypto.getRandomValues.bind(crypto);
    for (const [sample, bit] of [[0x02, 0], [0x03, 1], [0xfe, 0], [0xff, 1]] as const) {
      const spy = vi.spyOn(crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
        if (array instanceof Uint8Array && array.length === 1) {
          array[0] = sample;
          return array;
        }
        return real(array as never) as T;
      });
      const game = createSubliminalChallenge();
      expect(spy.mock.calls.some(([array]) => array instanceof Uint8Array && array.length === 1)).toBe(true);
      const first = await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array;
      const second = await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array;
      spy.mockRestore();
      expect(first.every((value, index) => value === second[index])).toBe(bit === 0);
      const result = await game.finish(bit);
      expect(result.won).toBe(true);
      expect(result.distinguishing).toEqual({ bit, guess: bit });
    }
  });

  it('gives every game a new signing key', async () => {
    const real = crypto.getRandomValues.bind(crypto);
    const spy = vi.spyOn(crypto, 'getRandomValues').mockImplementation(<T extends ArrayBufferView | null>(array: T): T => {
      if (array instanceof Uint8Array && array.length === 1) {
        array[0] = 0; // b = 0: RFC 6979 in every game
        return array;
      }
      return real(array as never) as T;
    });
    const signatures = new Set<string>();
    try {
      for (let index = 0; index < 3; index += 1) {
        const game = createSubliminalChallenge();
        const signature = await game.oracles.sign(CHALLENGE_MESSAGE) as Uint8Array;
        signatures.add(Array.from(signature, (value) => value.toString(16).padStart(2, '0')).join(''));
        await game.finish(0);
        game.dispose?.();
      }
    } finally {
      spy.mockRestore();
    }
    // RFC 6979 repeats a signature only for the same key, so three different signatures mean three keys.
    expect(signatures.size).toBe(3);
  });

  it('states the call limit, entropy size and refusal texts the kit uses', () => {
    expect(CHALLENGE_CALL_LIMIT).toBe(2);
    expect(CHALLENGE_ENTROPY_BYTES).toBe(32);
    const channel = readFileSync('src/ecdsa/channel.ts', 'utf8');
    expect(channel).toContain(`randomized(msg=this.message):Uint8Array{return p256.sign(enc.encode(msg),this.keys.secretKey,{lowS:true,extraEntropy:crypto.getRandomValues(new Uint8Array(${CHALLENGE_ENTROPY_BYTES}))});}`);
    const kit = readFileSync('python/labkit/game.py', 'utf8');
    expect(kit).toContain(`MESSAGE = ${JSON.stringify(CHALLENGE_MESSAGE)}\n`);
    expect(kit).toContain(`CALL_LIMIT = ${CHALLENGE_CALL_LIMIT}\n`);
    expect(kit).toContain(`ENTROPY_BYTES = ${CHALLENGE_ENTROPY_BYTES}\n`);
    expect(kit).toContain(`WORLDS = {0: ${JSON.stringify(WORLD_NAMES[0])}, 1: ${JSON.stringify(WORLD_NAMES[1])}}\n`);
    expect(kit).toContain(`WRONG_MESSAGE = ${JSON.stringify(CHALLENGE_TEXT.wrongMessage)}\n`);
    expect(kit).toContain(`TOO_MANY_CALLS = ${JSON.stringify(CHALLENGE_TEXT.tooManyCalls)}\n`);
    expect(kit).toContain(`NOT_VERIFIED = ${JSON.stringify(CHALLENGE_TEXT.notVerified)}\n`);
    expect(kit).toContain(`ANSWER = ${JSON.stringify(CHALLENGE_TEXT.answer)}\n`);
    expect(kit).toContain(`CLOSED = ${JSON.stringify(CHALLENGE_TEXT.closed)}\n`);
  });

  it('explains every result in plain words and names b', async () => {
    for (const bit of [0, 1] as const) {
      for (const guess of [0, 1] as const) {
        const result = await createSubliminalChallenge(fixture(bit)).finish(guess);
        expect(result.won).toBe(guess === bit);
        expect(result.title).toBe(guess === bit ? 'Correct signing mode' : 'Incorrect signing mode');
        expect(result.detail).toBe(`You answered ${guess}. This game used b = ${bit} (${bit === 0 ? 'RFC 6979' : 'fresh extra entropy'}).`);
      }
    }
    const game = createSubliminalChallenge(fixture(1));
    await game.oracles.sign(CHALLENGE_MESSAGE);
    const result = await game.finish(1);
    expect(result.queries).toEqual([{ method: 'sign', input: 'the public message', output: 'one valid 64-byte signature (r, then s)' }]);
    expect(result.record).toEqual({ construction: 'P-256/SHA-256 P1363 signatures', message: CHALLENGE_MESSAGE, calls: 1 });
  });

  it('refuses every wrong argument shape before it signs', async () => {
    for (const argument of [[], [CHALLENGE_MESSAGE], [CHALLENGE_MESSAGE, CHALLENGE_MESSAGE], new TextEncoder().encode(CHALLENGE_MESSAGE), `${CHALLENGE_MESSAGE} `, CHALLENGE_MESSAGE.toLowerCase(), 0, null]) {
      let signed = 0;
      const platform: SubliminalChallengePlatform = {
        randomBytes: () => Uint8Array.of(0),
        createSource: () => ({
          publicKey,
          deterministic: () => { signed += 1; return deterministic.slice(); },
          randomized: () => { signed += 1; return randomized[0].slice(); },
          nobleVerify: () => true,
          crossVerify: async () => true,
        }),
      };
      const game = createSubliminalChallenge(undefined, platform);
      await expect(game.oracles.sign(argument as never)).rejects.toThrow(CHALLENGE_TEXT.wrongMessage);
      expect(signed).toBe(0);
      expect(() => game.finish(0)).toThrow(CHALLENGE_TEXT.wrongMessage);
    }
  });
});


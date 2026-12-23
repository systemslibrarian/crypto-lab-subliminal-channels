import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { SOLUTION, STARTER } from './student-challenge.ts';

const require = createRequire(import.meta.url);
const read = (path: string): string => readFileSync(`python/${path}`, 'utf8');

describe('take-home Python kit', () => {
  it('ships the same starter and worked solution as the page', () => {
    expect(read('starters/distinguisher.py')).toBe(STARTER);
    expect(read('solutions/compare.py')).toBe(SOLUTION);
  });

  it('ships the exact helper file that the page loads', () => {
    const shared = readFileSync(require.resolve('crypto-lab-hidden-bit/python-helpers'), 'utf8');
    expect(read('labkit/helpers.py')).toBe(shared);
  });
});

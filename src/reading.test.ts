import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { READING_DATA, readingSectionMarkup, withReading } from './reading.ts';

const expected = [
  '10.1007/978-1-4684-4730-9_5',
  '10.1007/3-540-39799-x_5',
  '10.1007/3-540-48285-7_18',
  '10.6028/NIST.FIPS.186-5',
  '10.17487/RFC6979',
] as const;

describe('Further reading data', () => {
  it('pins the five selected catalog sources and Crossref check date', () => {
    expect(Object.values(READING_DATA.papers).map((paper) => paper.doi)).toEqual(expected);
    expect(Object.values(READING_DATA.papers).map((paper) => paper.library)).toEqual(['CL29764', 'CL17081', 'CL17417', 'CL11487', 'CL21398']);
    expect(Object.values(READING_DATA.papers).every((paper) => paper.checkedUtc === '2026-12-12')).toBe(true);
    const markup = readingSectionMarkup();
    for (const doi of expected) {
      expect(markup).toContain(`href="https://doi.org/${doi}"`);
      expect(markup).toContain(`>doi:${doi}</a>`);
    }
  });

  it('names only real exhibit ids and keeps Challenge notes free of decimal fractions', () => {
    const source = readFileSync('src/main.ts', 'utf8');
    for (const id of ['exhibit-1', 'exhibit-2', 'exhibit-3', 'exhibit-4']) expect(source).toContain(`id=\"${id}\"`);
    expect(source).toContain('id=\"challenge-host\"');
    const card = withReading('challenge', { construction: 'c', game: 'g', budget: 'b', predict: 'p' });
    expect(card.notes?.join(' ')).not.toMatch(/\b\d+\.\d+\b/);
  });

  it('keeps README DOI links synchronized', () => {
    const readme = readFileSync('README.md', 'utf8');
    for (const doi of expected) expect(readme).toContain(`doi:${doi}`);
  });
});

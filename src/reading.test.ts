import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXHIBIT_NOTES, READING_LIST, withReading } from './reading.ts';

const expected = [
  '10.1007/978-1-4684-4730-9_5',
  '10.1007/3-540-39799-x_5',
  '10.1007/3-540-48285-7_18',
  '10.6028/NIST.FIPS.186-5',
  '10.17487/RFC6979',
] as const;

/** The exhibits the notes name, with the element id of each on the page. */
const EXHIBIT_IDS: Readonly<Record<string, string>> = {
  'Exhibit 1 — Channel question': 'exhibit-1',
  'Exhibit 2 — Signer selection': 'exhibit-2',
  'Exhibit 3 — Ordinary verification and observer': 'exhibit-3',
  'Exhibit 4 — Boundaries and deterministic comparison': 'exhibit-4',
  Challenge: 'challenge-host',
};

/** The list as `npm run reading:write` puts it into the page and the README. */
function generated(file: string): string {
  const text = readFileSync(file, 'utf8');
  return text.slice(
    text.indexOf('<!-- BEGIN GENERATED FURTHER READING -->'),
    text.indexOf('<!-- END GENERATED FURTHER READING -->'),
  );
}

describe('Further reading data', () => {
  it('pins the five selected catalog sources and Crossref check date', () => {
    expect(READING_LIST.map((record) => record.doi)).toEqual(expected);
    expect(READING_LIST.map((record) => record.catalogId)).toEqual(['CL29764', 'CL17081', 'CL17417', 'CL11487', 'CL21398']);
    expect(READING_LIST.every((record) => record.checkedUtc === '2026-12-12')).toBe(true);
    const markup = generated('index.html');
    for (const doi of expected) {
      expect(markup).toContain(`href="https://doi.org/${doi}"`);
      expect(markup).toContain(`>doi:${doi}</a>`);
    }
  });

  it('names only real exhibit ids and keeps Challenge notes free of decimal fractions', () => {
    const source = readFileSync('src/main.ts', 'utf8');
    const named = new Set<string>();
    for (const record of READING_LIST) {
      for (const label of record.label.split(', ')) {
        named.add(label);
        expect(record.note).toContain(`${label}: `);
        expect(source).toContain(`id="${EXHIBIT_IDS[label]}"`);
      }
    }
    expect([...named].sort()).toEqual(Object.keys(EXHIBIT_IDS).sort());
    const card = withReading('challenge', { construction: 'c', game: 'g', budget: 'b', predict: 'p' });
    expect(card.notes).toHaveLength(3);
    expect(card.links).toHaveLength(3);
    expect(card.notes?.join(' ')).not.toMatch(/\b\d+\.\d+\b/);
    // The Challenge card's sentence is the one that closes that source's Further reading note.
    for (const { paper, why } of EXHIBIT_NOTES.challenge) {
      expect(READING_LIST.find((record) => record.doi === paper)?.note.endsWith(`Challenge: ${why}`)).toBe(true);
    }
  });

  it('keeps README DOI links synchronized', () => {
    const readme = generated('README.md');
    for (const doi of expected) expect(readme).toContain(`[doi:${doi}](https://doi.org/${doi})`);
  });
});

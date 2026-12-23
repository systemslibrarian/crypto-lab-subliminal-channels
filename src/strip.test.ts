import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const page = readFileSync('index.html', 'utf8');
const exhibits = readFileSync('src/main.ts', 'utf8');
const challenge = readFileSync('src/student-challenge.ts', 'utf8');
const verse = 'So whether you eat or drink or whatever you do, do it all for the glory of God. — 1 Corinthians 10:31';

describe('page layout', () => {
  it('numbers every exhibit in the strip under its own heading, then the Challenge', () => {
    const cells = [...page.matchAll(/<li><a class="exhibit-strip-item" href="#([^"]+)"><span class="exhibit-strip-num" aria-hidden="true">(\d\d)<\/span> ([^<]+)<\/a><\/li>/g)]
      .map(([, id, number, title]) => [id, number, title]);
    const headings = [...exhibits.matchAll(/<section class="panel" id="(exhibit-\d)">(?:<p class="eyebrow">[^<]*<\/p>)?<h2>([^<]+)<\/h2>/g)]
      .map(([, id, title], index) => [id, `0${index + 1}`, title]);
    expect(headings).toHaveLength(4);
    expect(cells).toEqual([...headings, ['challenge', '05', 'Challenge']]);
    expect(challenge).toContain("section.id = 'challenge';");
  });

  it('keeps the parts of the page in the shared order with the verse last', () => {
    const parts = [
      '<header class="cl-hero">', '<aside class="challenge-callout">', '<nav class="exhibit-strip"', 'id="workbench"', '</main>',
      '<!-- BEGIN GENERATED FURTHER READING -->', '<!-- BEGIN GENERATED RELATED DEMOS -->', '<footer class="scripture-footer">',
    ].map((part) => {
      expect(page.split(part), part).toHaveLength(2);
      return page.indexOf(part);
    });
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
    const text = page.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').trim();
    expect(text.endsWith(verse)).toBe(true);
  });
});

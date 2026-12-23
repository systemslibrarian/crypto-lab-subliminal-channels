import {
  withReadingNotes,
  type ReadingData,
  type ReadingPaper,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';
import readingList from './reading.json';

/** One record of src/reading.json, the page's Further reading list. That list is written into
 * index.html and README.md by scripts/reading-sync.mjs (npm run reading:write). Relevant sections
 * were read before its notes were written; DOI metadata was checked against Crossref on
 * 12 December 2026. */
export interface ReadingRecord {
  readonly label: string;
  readonly citation: string;
  readonly doi: string | null;
  readonly catalogId: string | null;
  readonly checkedUtc: string;
  readonly officialSource?: string;
  readonly linkLabel?: string;
  readonly noDoiReason?: string;
  readonly note: string;
}

export const READING_LIST: readonly ReadingRecord[] = readingList;

/** The Challenge card also points at three sources from inside its own panel: the Further reading
 * entries with these DOIs, under the short names the card's links show. */
const RFC6979 = '10.17487/RFC6979';
const FIPS = '10.6028/NIST.FIPS.186-5';
const DSA_CHANNEL = '10.1007/3-540-48285-7_18';
const SHORT_NAMES: Readonly<Record<string, string>> = {
  [RFC6979]: 'Pornin (2013)',
  [FIPS]: 'NIST FIPS 186-5 (2023)',
  [DSA_CHANNEL]: 'Simmons, “Subliminal Communication is Easy Using the DSA”',
};

function paperFromList(doi: string): ReadingPaper {
  const record = READING_LIST.find((entry) => entry.doi === doi);
  if (!record) throw new Error(`The Challenge cites ${doi}, which is not in src/reading.json.`);
  return {
    doi,
    cite: record.citation.replace(/\.$/, ''),
    short: SHORT_NAMES[doi]!,
    library: record.catalogId ?? doi,
    checkedUtc: record.checkedUtc,
  };
}

/** Panel id (an element id on the page) to the Further reading entries its card cites, with the
 * card's own sentence. The same sentences close those entries' notes in src/reading.json. */
export const EXHIBIT_NOTES = {
  challenge: [
    { paper: RFC6979, why: 'Its section 3 makes the nonce k from the key and the message only (the b = 0 signer), and also shows how to add extra random data to k (the b = 1 signer).' },
    { paper: FIPS, why: 'The standard that defines ECDSA. Both signers in this game make valid ECDSA signatures by its rules.' },
    { paper: DSA_CHANNEL, why: 'Shows that a DSA signer can hide information in its free choice of signature. This is the choice that RFC 6979 takes away.' },
  ],
} as const;

const CARD_READING: ReadingData = {
  papers: Object.fromEntries(Object.keys(SHORT_NAMES).map((doi) => [doi, paperFromList(doi)])),
  exhibits: EXHIBIT_NOTES,
  labels: {},
};

export function withReading(id: keyof typeof EXHIBIT_NOTES, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(CARD_READING, id, card);
}

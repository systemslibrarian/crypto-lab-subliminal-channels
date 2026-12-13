import {
  renderReadingSection,
  withReadingNotes,
  type ReadingData,
  type StudentExerciseCard,
} from 'crypto-lab-hidden-bit/experiments';

/** Relevant sections were read before these notes were written. DOI metadata
 * was checked against Crossref on 12 December 2026. */
export const READING_DATA = {
  papers: {
    prisoners: {
      doi: '10.1007/978-1-4684-4730-9_5',
      cite: 'Gustavus J. Simmons, “The Prisoners’ Problem and the Subliminal Channel,” Advances in Cryptology, 1984, pp. 51–67',
      short: 'Simmons (1984)',
      library: 'CL29764',
      checkedUtc: '2026-12-12',
    },
    secureChannel: {
      doi: '10.1007/3-540-39799-x_5',
      cite: 'Gustavus J. Simmons, “A Secure Subliminal Channel (?),” Advances in Cryptology — CRYPTO ’93, 1994, pp. 33–41',
      short: 'Simmons, “A Secure Subliminal Channel (?)”',
      library: 'CL17081',
      checkedUtc: '2026-12-12',
    },
    dsaChannel: {
      doi: '10.1007/3-540-48285-7_18',
      cite: 'Gustavus J. Simmons, “Subliminal Communication is Easy Using the DSA,” Advances in Cryptology — EUROCRYPT ’93, 1994, pp. 218–232',
      short: 'Simmons, “Subliminal Communication is Easy Using the DSA”',
      library: 'CL17417',
      checkedUtc: '2026-12-12',
    },
    fips: {
      doi: '10.6028/NIST.FIPS.186-5',
      cite: 'National Institute of Standards and Technology (US), “Digital Signature Standard (DSS),” FIPS 186-5, 2023',
      short: 'NIST FIPS 186-5 (2023)',
      library: 'CL11487',
      checkedUtc: '2026-12-12',
    },
    rfc6979: {
      doi: '10.17487/RFC6979',
      cite: 'T. Pornin, “Deterministic Usage of the Digital Signature Algorithm (DSA) and Elliptic Curve Digital Signature Algorithm (ECDSA),” RFC 6979, 2013',
      short: 'Pornin (2013)',
      library: 'CL21398',
      checkedUtc: '2026-12-12',
    },
  },
  exhibits: {
    'exhibit-1': [
      { paper: 'prisoners', why: 'The prisoners-and-warden model introduces a channel carried inside otherwise permitted authenticated communication.' },
      { paper: 'secureChannel', why: 'The security caveats explain why a documented symbol channel is not automatically secret or undetectable.' },
    ],
    'exhibit-2': [
      { paper: 'dsaChannel', why: 'The DSA construction distinguishes narrowband selection channels from higher-capacity channels controlled by the signer.' },
      { paper: 'fips', why: 'The ECDSA per-message secret, signing and verification procedures define the genuine signatures selected by this exhibit.' },
    ],
    'exhibit-3': [
      { paper: 'fips', why: 'The verification procedure checks signature validity for the message and public key, not the signer’s reason for selecting one valid encoding.' },
    ],
    'exhibit-4': [
      { paper: 'rfc6979', why: 'Sections one and three define deterministic nonce generation, explaining why identical key and message inputs repeat this signature.' },
      { paper: 'secureChannel', why: 'The caveats keep the deterministic comparison scoped to this signer-choice mechanism rather than all possible channels.' },
    ],
    challenge: [
      { paper: 'rfc6979', why: 'The deterministic procedure supplies the equal-signature world used by the Challenge.' },
      { paper: 'fips', why: 'The ECDSA algorithms define the valid P-256 signatures returned in both worlds.' },
      { paper: 'dsaChannel', why: 'The narrowband channel model motivates distinguishing signer-selected randomized outputs from a deterministic signing path.' },
    ],
  },
  labels: {
    'exhibit-1': 'Exhibit 1 — Channel question',
    'exhibit-2': 'Exhibit 2 — Signer selection',
    'exhibit-3': 'Exhibit 3 — Ordinary verification and observer',
    'exhibit-4': 'Exhibit 4 — Boundaries and deterministic comparison',
    challenge: 'Challenge',
  },
} as const satisfies ReadingData;

export function withReading(id: string, card: StudentExerciseCard): StudentExerciseCard {
  return withReadingNotes(READING_DATA, id, card);
}

export function readingSectionMarkup(): string {
  return renderReadingSection(READING_DATA);
}

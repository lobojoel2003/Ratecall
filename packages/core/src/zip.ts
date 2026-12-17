/**
 * First three digits of a ZIP code to state, as USPS assigns them.
 * Ranges are inclusive. Military (AA/AE/AP) and territories are left out.
 */
// prettier-ignore
const RANGES: Array<[from: number, to: number, state: string]> = [
  [10, 27, 'MA'], [28, 29, 'RI'], [30, 38, 'NH'], [39, 49, 'ME'], [50, 54, 'VT'],
  [55, 55, 'MA'], [56, 59, 'VT'], [60, 69, 'CT'], [70, 89, 'NJ'], [100, 149, 'NY'],
  [150, 196, 'PA'], [197, 199, 'DE'], [200, 200, 'DC'], [201, 201, 'VA'], [202, 205, 'DC'],
  [206, 219, 'MD'], [220, 246, 'VA'], [247, 268, 'WV'], [270, 289, 'NC'], [290, 299, 'SC'],
  [300, 319, 'GA'], [320, 349, 'FL'], [350, 369, 'AL'], [370, 385, 'TN'], [386, 397, 'MS'],
  [398, 399, 'GA'], [400, 427, 'KY'], [430, 459, 'OH'], [460, 479, 'IN'], [480, 499, 'MI'],
  [500, 528, 'IA'], [530, 549, 'WI'], [550, 567, 'MN'], [569, 569, 'DC'], [570, 577, 'SD'],
  [580, 588, 'ND'], [590, 599, 'MT'], [600, 629, 'IL'], [630, 658, 'MO'], [660, 679, 'KS'],
  [680, 693, 'NE'], [700, 714, 'LA'], [716, 729, 'AR'], [730, 749, 'OK'], [750, 799, 'TX'],
  [800, 816, 'CO'], [820, 831, 'WY'], [832, 838, 'ID'], [840, 847, 'UT'], [850, 865, 'AZ'],
  [870, 884, 'NM'], [885, 885, 'TX'], [889, 898, 'NV'], [900, 961, 'CA'], [967, 968, 'HI'],
  [970, 979, 'OR'], [980, 994, 'WA'], [995, 999, 'AK'],
];

/** Returns the five-digit ZIP in a string such as "27601-1234", or undefined. */
export function normalizeZip(input: string): string | undefined {
  const m = /^\s*(\d{5})(?:[-\s]?\d{4})?\s*$/.exec(input);
  return m?.[1];
}

export function isValidZip(input: string): boolean {
  return normalizeZip(input) !== undefined;
}

/** The state a ZIP code is in, from its first three digits. */
export function stateForZip(zip: string): string | undefined {
  const normalized = normalizeZip(zip);
  if (!normalized) return undefined;
  const prefix = Number(normalized.slice(0, 3));
  for (const [from, to, state] of RANGES) {
    if (prefix >= from && prefix <= to) return state;
  }
  return undefined;
}

/**
 * Whether a service-area entry covers a ZIP. Entries are ZIP prefixes:
 * five digits for an exact ZIP, fewer for a whole area.
 */
export function zipMatches(prefix: string, zip: string): boolean {
  return prefix.length > 0 && prefix.length <= 5 && zip.startsWith(prefix);
}

import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import type { Store } from './store/types.ts';

/**
 * Splits one CSV line, honouring double-quoted fields with commas and "" escapes.
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]!;
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current);
  return fields.map((f) => f.trim());
}

export function utilityIdFor(name: string, eiaId: number): string {
  const base = name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return `${base}-eia${eiaId}`;
}

/** "Lakeside Electric Cooperative, Inc." → "Lakeside Electric Cooperative". */
export function shortNameFor(name: string): string {
  const short = name
    .replace(/[,\s]*\b(Company|Co|Inc|Incorporated|Corporation|Corp|LLC|L\.L\.C)\b\.?/gi, '')
    .replace(/[\s,.&-]+$/, '')
    .trim();
  return short || name;
}

export interface ZipImportReport {
  rows: number;
  utilities: number;
  serviceAreas: number;
  skipped: number;
}

/**
 * Imports the public "U.S. Electric Utility Companies and Rates: Look-up by
 * Zipcode" CSV files from OpenEI/NREL (columns: zip, eiaid, utility_name,
 * state, service_type, ownership, ...). Rows for the same utility are merged.
 */
export async function importZipCsv(
  store: Store,
  path: string,
  log: (message: string) => void = console.log,
): Promise<ZipImportReport> {
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  let header: string[] | undefined;
  const utilities = new Map<number, { name: string; state: string }>();
  const areas: Array<{ utilityId: string; zipPrefix: string }> = [];
  const report: ZipImportReport = { rows: 0, utilities: 0, serviceAreas: 0, skipped: 0 };

  for await (const line of lines) {
    if (!line.trim()) continue;
    const fields = parseCsvLine(line);
    if (!header) {
      header = fields.map((f) => f.toLowerCase());
      for (const required of ['zip', 'eiaid', 'utility_name', 'state']) {
        if (!header.includes(required)) throw new Error(`CSV is missing the "${required}" column`);
      }
      continue;
    }
    report.rows += 1;
    const get = (name: string) => fields[header!.indexOf(name)] ?? '';
    const zip = get('zip').padStart(5, '0');
    const eiaId = Number(get('eiaid'));
    const name = get('utility_name');
    const state = get('state').toUpperCase();
    if (
      !/^\d{5}$/.test(zip) ||
      !Number.isInteger(eiaId) ||
      eiaId <= 0 ||
      !name ||
      !/^[A-Z]{2}$/.test(state)
    ) {
      report.skipped += 1;
      continue;
    }
    if (!utilities.has(eiaId)) utilities.set(eiaId, { name, state });
    areas.push({ utilityId: String(eiaId), zipPrefix: zip });
  }

  // Reuse a curated utility record when one already carries this EIA id.
  const idFor = new Map<number, string>();
  for (const [eiaId, u] of utilities) {
    const existing = await store.utilityIdForEia(eiaId);
    idFor.set(eiaId, existing ?? utilityIdFor(u.name, eiaId));
    if (existing) continue;
    await store.upsertUtility({
      id: idFor.get(eiaId)!,
      name: u.name,
      shortName: shortNameFor(u.name),
      state: u.state,
      services: ['electric'],
      eiaId,
    });
  }
  report.utilities = utilities.size;
  report.serviceAreas = await store.addServiceAreas(
    areas.map((a) => ({ utilityId: idFor.get(Number(a.utilityId))!, zipPrefix: a.zipPrefix })),
  );
  log(
    `Imported ${report.utilities} utilities and ${report.serviceAreas} new ZIP links from ${report.rows} rows (${report.skipped} skipped)`,
  );
  return report;
}

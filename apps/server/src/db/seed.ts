import type { Dataset } from '@ratecall/core';
import type { Store } from '../store/types.ts';

/** Loads a dataset (the demo data, or curated case files) into a store. */
export async function seed(store: Store, dataset: Dataset): Promise<void> {
  for (const utility of dataset.utilities) await store.upsertUtility(utility);
  await store.addServiceAreas(dataset.serviceAreas);
  for (const rateCase of dataset.cases) await store.upsertCase(rateCase);
  await store.insertFilings(dataset.filings);
}

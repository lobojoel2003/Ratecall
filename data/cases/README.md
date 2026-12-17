# Case files

Each JSON file here describes utilities, the ZIP codes they serve, their rate cases,
known filings and the docket sources the watcher should read. Load them with:

```bash
ratecall-server import-cases data/cases/*.json
```

Every file is validated by the test suite (`apps/server/test/data.test.ts`).
`example.json` is a complete, **fictional** example.

## Shape

```jsonc
{
  "utilities": [
    {
      "id": "slug",
      "name": "…",
      "shortName": "…",
      "state": "WI",
      "services": ["electric"],
      "eiaId": 12345,
    },
  ],
  "serviceAreas": [{ "utilityId": "slug", "zipPrefix": "537" }], // 1–5 digits
  "cases": [/* see below */],
  "filings": [
    { "id": "…", "caseId": "slug", "filedOn": "2027-03-01", "title": "…", "kind": "application" },
  ],
  "sources": [{ "caseId": "slug", "adapter": "rss", "docket": "…", "url": "https://…" }],
}
```

### A case

| Field                                     | Notes                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `id`                                      | Lowercase slug, e.g. `example-river-power-2027`                                                              |
| `utilityId`, `state`                      | The utility and the two-letter state of the commission                                                       |
| `service`                                 | `electric` or `gas`                                                                                          |
| `docketNumber`, `title`                   | As the commission writes them                                                                                |
| `status`                                  | `filed`, `discovery`, `hearings`, `settlement`, `awaiting-decision`, `decided`, `withdrawn`                  |
| `summary`                                 | Two to four plain sentences: how much, what for, what changes on the bill                                    |
| `requestedIncreaseUsd`                    | Extra revenue per year, in dollars                                                                           |
| `requestedPercent`                        | Optional overall percentage                                                                                  |
| `filedOn`                                 | `YYYY-MM-DD`                                                                                                 |
| `hearings`                                | `[{ kind: "public" \| "evidentiary", startsAt: ISO timestamp with offset, location?, virtualUrl?, notes? }]` |
| `commentDeadline`                         | ISO timestamp with offset, in the commission's time zone                                                     |
| `commentUrl`, `commentEmail`, `docketUrl` | Where people comment and where the record lives                                                              |
| `decisionExpected`                        | `YYYY-MM-DD`, if the schedule gives one                                                                      |
| `drivers`                                 | `[{ label, amountUsd, plain }]` — must add up to `requestedIncreaseUsd`                                      |
| `phases`                                  | Multi-year steps: `[{ label, effective, amountUsd }]`                                                        |
| `tariffs`                                 | At least one; see below                                                                                      |
| `settlement`                              | `{ filedOn, amountUsd, summary }` once one is filed                                                          |

### A tariff

```json
{
  "rateClass": "Rg-1",
  "label": "Residential",
  "aliases": ["Residential", "Rg1"],
  "unit": "kWh",
  "typicalMonthlyUsage": 650,
  "current": { "customerCharge": 19, "blocks": [{ "upTo": null, "rate": 0.1412 }] },
  "proposed": { "customerCharge": 22, "blocks": [{ "upTo": null, "rate": 0.1488 }] },
  "note": "Optional: e.g. delivery charges only"
}
```

`blocks` are cumulative monthly usage tiers (`upTo: null` means "everything above").
`aliases` are the names that appear on bills, used to match an uploaded bill to its
rate class. Use the utility's own "typical customer" usage from its filing.

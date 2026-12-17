# Contributing to Ratecall

Thank you for helping households take part in rate cases. There are three ways to
help, and the first needs no code at all.

## 1. Add or correct a rate case

Real cases live in `data/cases/*.json`, one file per utility or case. The format is
described in [`data/cases/README.md`](data/cases/README.md); `example.json` is a
complete, fictional example.

1. Find the case on the commission's e-filing system and read the utility's
   application, the notice of hearings and the procedural schedule.
2. Copy `example.json`, fill in what you found, and link the docket in `docketUrl`.
   Every number should be traceable to a filing.
3. Run `npm test`. The suite validates every case file: dates, required fields, and
   that the cost drivers add up to the request.
4. Open a pull request saying where each number came from.

Not comfortable with JSON? [Open an issue](https://github.com/lobojoel2003/Ratecall/issues/new?template=rate_case.yml)
with the docket link and we will do the rest.

## 2. Teach the watcher a new state

Docket adapters live in `packages/scrapers` under the Apache-2.0 license. Many
commissions already publish per-docket RSS feeds or simple HTML tables, which the
existing `rss` and `html-table` adapters read with configuration only:

```bash
npx tsx packages/scrapers/src/cli.ts html-table "E-41, Sub 1187" "https://…/docket" \
  '{"rowSelector":"#filings tbody tr","dateSelector":".date","titleSelector":".desc","filerSelector":".party"}'
```

If a state needs code, add an adapter in `packages/scrapers/src/adapters/`, register
it in `scrape.ts`, and add a saved copy of a real page to `test/fixtures` with a test.
Please keep the fetcher's manners: no parallel requests to one host, respect
robots.txt, and never log in or get around access controls.

## 3. Work on the app

```bash
npm ci
npm run dev        # API on :8787, web app on :5173
npm run check      # format, lint, typecheck, unit tests
```

For the Postgres tests, point `TEST_DATABASE_URL` at a throwaway database (the tests
drop and recreate its `public` schema):

```bash
TEST_DATABASE_URL=postgres://ratecall:ratecall@localhost:5432/ratecall_test npm test
```

Browser journeys run against the built app:

```bash
npm run build && npm run test:e2e
```

### Guidelines

- Write for someone reading a utility bill at the kitchen table: short sentences,
  no jargon without an explanation.
- Keep bills on the device. Nothing parsed from a bill may be sent to the server.
- Comments must stay in the person's own words. Ratecall can prompt; it must not
  write opinions for them.
- Accessibility is a requirement: labels on every control, keyboard support,
  sufficient contrast, and respect for reduced motion.
- Add tests with every change; CI runs formatting, lint, types, unit, Postgres,
  end-to-end and container checks.

## Releases

Versions follow [Semantic Versioning](https://semver.org/) and all packages share one
version. To release:

1. `npm run version:bump -- patch` (or `minor`, `major`, or an exact version).
2. Describe the changes in the new section of `CHANGELOG.md`.
3. Commit, tag and push:

   ```bash
   git commit -am "Release v1.0.1" && git tag -a v1.0.1 -m "Ratecall 1.0.1" && git push --follow-tags
   ```

The Release workflow checks that the tag matches `package.json`, runs the full test
suite, and publishes the GitHub release, its artifacts and the container image.

## Code of conduct

Everyone taking part is expected to follow the [code of conduct](CODE_OF_CONDUCT.md).

## License of contributions

Contributions to `packages/scrapers` are licensed under Apache-2.0; everything else
under AGPL-3.0-or-later, as described in the [README](README.md#license).

# Changelog

All notable changes to Ratecall are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Every build also
carries a build number (the CI run number) and commit, shown in the site
footer, at `/api/health` and by `ratecall-server version`.

## [Unreleased]

## [1.0.0] - 2026-12-17

The first release: find a household's open rate case by ZIP code, see what it
means for their own bill, and get a comment to the regulator before the
deadline.

### Added

- **ZIP lookup** that maps a ZIP code to the utilities serving it, their open
  rate cases, and the state commission for all 50 states and DC.
- **Plain-words case page**: "Your utility wants $X more a year; for a typical
  home that is about $Y a month", where the money would go, the case timeline,
  settlements and multi-year phases, the latest docket filings and a glossary.
- **Live countdowns** to the next public hearing and the comment deadline, in
  the commission's own time zone, plus calendar (.ics) downloads.
- **Bill estimator** with block pricing and riders. Upload a PDF bill and it is
  read in the browser with pdf.js, never uploaded: usage, billing period and
  rate class are picked out, shown with the line they came from, and matched to
  the case's tariffs. Gas bills in CCF are converted to therms.
- **Guided comment** in four steps that helps people write in their own words,
  checks for account numbers and other personal details, and hands off to the
  commission's form, email, clipboard or a text file.
- **Docket alerts**: double opt-in email when a settlement, recommended decision
  or final order is filed, with one-click unsubscribe (RFC 8058), and an Atom
  feed per case.
- **Docket watcher** with Apache-2.0 scrapers: a polite fetcher (per-host
  spacing, robots.txt, conditional requests, backoff), RSS/Atom and HTML-table
  adapters and a filing classifier. New sources are baselined so subscribers
  are never sent a docket's history.
- **Postgres store** with migrations, a curated case-file format validated in
  CI, and an importer for the OpenEI utility-by-ZIP dataset. An in-memory store
  runs the app with no database.
- **Fictional sample dataset** of seven utilities and eight cases, with dates
  kept relative to today, and two sample PDF bills.
- **Static demo build** for GitHub Pages that runs entirely in the browser.
- **Container image** (multi-arch, non-root, health-checked) and a Compose stack
  with Postgres, the watcher and Mailpit.
- **CI/CD**: formatting, lint, typecheck, unit and Postgres integration tests
  with coverage, Playwright journeys on desktop and mobile, image smoke tests,
  CodeQL, Dependabot, releases published automatically for each new version on
  `main` (or a pushed tag) with checksums and build provenance,
  and automatic deployment of the demo site.

[Unreleased]: https://github.com/lobojoel2003/Ratecall/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/lobojoel2003/Ratecall/releases/tag/v1.0.0

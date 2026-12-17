<div align="center">

<img src="docs/images/logo.svg" width="88" height="88" alt="Ratecall logo: a lightning bolt on a dark tile">

# Ratecall

**Helping households take part in utility rate cases.**

Find the open rate case for your utility, see what it would add to your own bill,<br>
and get to the hearing or the comment form before the deadline.

[![CI](https://github.com/lobojoel2003/Ratecall/actions/workflows/ci.yml/badge.svg)](https://github.com/lobojoel2003/Ratecall/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/lobojoel2003/Ratecall?sort=semver&color=f5b301)](https://github.com/lobojoel2003/Ratecall/releases/latest)
[![Demo](https://img.shields.io/badge/demo-live-111a2e)](https://lobojoel2003.github.io/Ratecall/)
[![Container](https://img.shields.io/badge/ghcr.io-ratecall-2f6fed?logo=docker&logoColor=white)](https://github.com/lobojoel2003/Ratecall/pkgs/container/ratecall)
[![License: AGPL-3.0](https://img.shields.io/badge/app-AGPL--3.0-blue)](LICENSE)
[![Scrapers: Apache-2.0](https://img.shields.io/badge/scrapers-Apache--2.0-green)](packages/scrapers/LICENSE)

[**Try the demo**](https://lobojoel2003.github.io/Ratecall/) · [Releases](https://github.com/lobojoel2003/Ratecall/releases) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

<img src="docs/images/case.png" alt="A Ratecall case page. Headline: Cedar Hollow Electric wants $612 million more a year. For a typical home that is about $16.50 a month. Beside it, live countdowns to the written comment deadline and the next public hearing." width="900">

</div>

## Why

When an electric or gas utility asks regulators to raise rates, there is a public
docket, hearings and a comment period, but few customers know when or how to take
part. The cases are big and technical:

- Utilities asked for **$18.6 billion** in rate increases in the first half of 2026,
  including $9.2 billion in the second quarter, touching more than **56 million
  customers** ([PowerLines](https://powerlines.org/wp-content/uploads/2026/07/PowerLines_UBAR-Q2-2026.pdf)).
- North Carolina's attorney general filed **700 pages** of testimony against one
  Duke Energy plan. That is what an ordinary customer is up against.

Existing tools stop short. The [Electric Choice tracker](https://www.electricchoice.com/utilities/rate-filings/)
lists pending electric cases with amounts and docket links but no hearing dates or
comment deadlines, and does not help anyone comment. Datasets such as
[Utility-Rate-Cases](https://github.com/yutongsi/Utility-Rate-Cases) and explainers
such as [utility-rate-cases-101](https://github.com/hendeal-cyber/utility-rate-cases-101)
describe cases but do not get a household to the hearing. Ratecall is about **your
own bill** and **your own deadline**.

## What it does

<table>
<tr>
<td width="50%" valign="top">

### 1 · Find your case

Enter a ZIP code. Ratecall finds the utilities that serve it, their open rate
cases, and the state commission that decides them, for all 50 states and DC.

### 2 · Understand it, in plain words

What the utility wants and why, split into the parts that make up the request,
with the case timeline, any settlement, multi-year steps, the latest docket
filings and a glossary of docket words.

</td>
<td width="50%" valign="top">

<img src="docs/images/home.png" alt="Ratecall home page with a ZIP code search and three statistics: $18.6 billion requested, 56 million customers, 700 pages of testimony." width="100%">

</td>
</tr>
</table>

<img src="docs/images/plain-words.png" alt="What they are asking for, in plain words: a bar split into grid upgrades, higher profit rate, closing coal plants early, new solar and batteries, and higher operating costs, each with an amount, share and a one-line explanation." width="100%">

### 3 · See what it means for your bill

Upload a PDF bill and the estimate uses **your own usage and rate class**. The bill is
read in the browser with [pdf.js](https://mozilla.github.io/pdf.js/) and **never
leaves the device**; Ratecall only picks out energy used, the billing period and the
rate class, and shows the line each came from so you can check it. Block pricing,
fixed charges and riders are modelled, gas bills in CCF are converted to therms, and
a slider lets you explore other usage levels.

<img src="docs/images/bill.png" alt="The bill estimator after reading a sample bill: 1,124 kWh in 30 days on Residential Service, with an estimated change of +$18.04 a month, +$216.48 a year, and bars comparing the current and proposed bill." width="100%">

### 4 · Have your say before the deadline

Live countdowns to the next public hearing and the comment deadline, in the
commission's time zone, plus a calendar file. A four-step guided form helps people
write a comment **in their own words**: Ratecall asks questions, it does not put
opinions in anyone's mouth. It warns about account numbers and other personal
details before anything becomes a public record, then hands off to the commission's
form, email, the clipboard or a text file.

<img src="docs/images/comment.png" alt="The guided comment, review step: a letter to the Pennsylvania Public Utility Commission built from the person's own answers, with copy and download buttons and the deadline." width="100%">

### 5 · Hear when it is decided

A docket watcher emails people (double opt-in, one-click unsubscribe) when a
settlement, recommended decision or final order lands. Every case also has an Atom
feed.

<table>
<tr>
<td width="62%"><img src="docs/images/case-dark.png" alt="A gas rate case page in dark mode with a settlement proposed and a five-day countdown to the comment deadline." width="100%"></td>
<td width="38%"><img src="docs/images/mobile.png" alt="The results page on a phone, showing two rate cases for one ZIP code." width="100%"></td>
</tr>
</table>

## Try it

- **Live demo:** <https://lobojoel2003.github.io/Ratecall/> runs entirely in your
  browser with the sample data. Try ZIP `27601`, `12401` (two cases: electric and
  gas), `85004`, `75201`, `80202`, `94110` or `15213`, then press **Try a sample bill**.
- **Your own machine:** see [Quick start](#quick-start).

> [!NOTE]
> The demo utilities, dockets and amounts are **fictional** and clearly labelled as
> samples. Their dates move with today's date so the countdowns always have something
> to count down to. A deployment shows real cases once they are loaded (see [Data](#data)).

## Quick start

Requires Node.js 22.13 or newer.

```bash
git clone https://github.com/lobojoel2003/Ratecall.git
```

```bash
cd Ratecall && npm ci
```

```bash
npm run dev
```

Open <http://localhost:5173>. Without a database the server uses an in-memory store
with the sample data and writes alert emails to its log.

### With Docker

```bash
docker compose up --build
```

This starts Postgres, the app on <http://localhost:8787>, the docket watcher, and
[Mailpit](https://mailpit.axllent.org/) on <http://localhost:8025> so you can read
the alert emails. Released images are published to GHCR:

```bash
docker run -p 8787:8787 ghcr.io/lobojoel2003/ratecall:latest
```

### Production build

```bash
npm run build && DATABASE_URL=postgres://… npm start
```

The server applies migrations on start (set `MIGRATE_ON_START=false` to opt out) and
serves the built web app and the API from one process.

## Architecture

<img src="docs/images/architecture.svg" alt="Architecture: the browser app and pdf.js reader use the core package and call the Hono API; the API reads Postgres; the docket watcher uses the Apache-2.0 scrapers to read commission e-filing systems, writes filings to Postgres and sends email through SMTP; curated case files are imported into Postgres." width="100%">

| Path                | What it is                                                                                                              | License    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------- |
| `packages/core`     | Rate case model, bill-impact maths, bill text parser, comment builder, countdowns, calendar files, commission directory | AGPL-3.0   |
| `packages/scrapers` | Polite fetcher, RSS/Atom and HTML-table docket adapters, date parsing, filing classifier, `ratecall-scrape` CLI         | Apache-2.0 |
| `apps/server`       | Hono API, Postgres and in-memory stores, migrations, docket watcher, mailer, `ratecall-server` CLI                      | AGPL-3.0   |
| `apps/web`          | React app; builds for the server or as a static demo                                                                    | AGPL-3.0   |
| `db/migrations`     | Postgres schema                                                                                                         | AGPL-3.0   |
| `data/`             | Curated case files and ZIP data                                                                                         | AGPL-3.0   |

The scrapers carry the permissive Apache-2.0 license so commissions, newsrooms and
advocates can reuse them anywhere; they do not depend on the AGPL code.

## Data

Ratecall combines three kinds of data:

1. **Who serves a ZIP code.** Import the public
   "U.S. Electric Utility Companies and Rates: Look-up by Zipcode" CSV files from
   [OpenEI](https://data.openei.org/) (`ratecall-server import-zips iou_zipcodes.csv non_iou_zipcodes.csv`).
   Service areas can also be ZIP prefixes, so one row can cover a region.
2. **Rate cases.** Amounts, tariffs, hearings and deadlines are curated from each
   commission's docket into JSON case files. The format is documented in
   [`data/cases/README.md`](data/cases/README.md) and every file is validated by the
   test suite, including a check that the cost drivers add up to the request.
3. **Docket activity.** The watcher reads each case's docket with a scraper adapter
   and records new filings. See [`packages/scrapers`](packages/scrapers/README.md) to
   add a state.

## Configuration

| Variable                 | Default                       | Purpose                                                |
| ------------------------ | ----------------------------- | ------------------------------------------------------ |
| `DATABASE_URL`           | _(unset: in-memory store)_    | Postgres connection string                             |
| `PORT` / `HOST`          | `8787` / `0.0.0.0`            | Where the server listens                               |
| `PUBLIC_URL`             | `http://localhost:$PORT`      | Base for links in emails, feeds and calendar files     |
| `SMTP_URL`               | _(unset: log emails)_         | e.g. `smtp://user:pass@smtp.example.org:587`           |
| `MAIL_FROM`              | `Ratecall <alerts@localhost>` | Sender of alert emails                                 |
| `RATECALL_DEMO`          | `true`                        | Load the sample dataset into an empty database         |
| `MIGRATE_ON_START`       | `true`                        | Apply migrations when `serve` starts                   |
| `WATCH_INTERVAL_MINUTES` | `60`                          | How often `watch` checks dockets (minimum 5)           |
| `TRUST_PROXY`            | `false`                       | Use `X-Forwarded-For` for rate limiting behind a proxy |
| `WEB_DIST`               | `apps/web/dist`               | Where the built web app is                             |

## Command line

```text
ratecall-server serve                       Run the API and the web app
ratecall-server migrate                     Apply database migrations
ratecall-server seed --demo                 Load the fictional sample dataset
ratecall-server import-cases <file.json>…   Load curated case files
ratecall-server import-zips <file.csv>…     Load OpenEI utility-by-ZIP files
ratecall-server add-source <caseId> <adapter> <docket> <url> [options-json]
ratecall-server watch [--once]              Check watched dockets and send alerts
ratecall-server version                     Print version, build number and commit
```

From the repository, run any of these with `npm run cli --workspace @ratecall/server -- <command>`.

## API

| Method | Path                          | Returns                                                  |
| ------ | ----------------------------- | -------------------------------------------------------- |
| `GET`  | `/api/health`                 | Status, version, build number, commit, store and mailer  |
| `GET`  | `/api/lookup?zip=27601`       | State, commission, utilities and their cases for a ZIP   |
| `GET`  | `/api/cases`                  | Every case, most urgent deadline first                   |
| `GET`  | `/api/cases/:id`              | One case with its utility, commission and filings        |
| `GET`  | `/api/cases/:id/calendar.ics` | Hearings and the comment deadline as iCalendar           |
| `GET`  | `/api/cases/:id/feed.xml`     | The docket's filings as an Atom feed                     |
| `GET`  | `/api/stats`                  | Open cases, total requested, customers affected          |
| `POST` | `/api/watch`                  | `{ caseId, email }` → sends a confirmation email (`202`) |
| `POST` | `/api/watch/confirm`          | `{ token }` → confirms alerts                            |
| `POST` | `/api/watch/unsubscribe`      | `{ token }` or one-click (RFC 8058) → stops alerts       |

## Privacy and security

- **Bills stay on the device.** PDF parsing happens in the browser; no bill, name,
  address or account number is ever sent to the server.
- **Alerts are opt-in.** Double opt-in by email; links open a page with a button so
  mail scanners cannot confirm or cancel on someone's behalf; every alert has a
  one-click unsubscribe. The sign-up endpoint answers the same way for new and
  existing addresses and is rate limited.
- **No trackers.** Fonts are self-hosted; there are no analytics or third-party
  scripts. A strict Content Security Policy and other security headers are set on
  every response.
- **Polite scraping.** One request per host every few seconds, robots.txt respected,
  conditional requests so unchanged dockets cost almost nothing.

Report vulnerabilities privately; see [SECURITY.md](SECURITY.md).

## Development

```bash
npm run check
```

runs formatting, lint, typecheck and the unit tests. Set `TEST_DATABASE_URL` to a
throwaway Postgres database to include the integration tests, and run the browser
journeys with:

```bash
npm run build && npm run test:e2e
```

| Command                 | Does                                                      |
| ----------------------- | --------------------------------------------------------- |
| `npm run dev`           | API on :8787 and Vite on :5173 with hot reload            |
| `npm test`              | Vitest across all packages                                |
| `npm run test:coverage` | The same with a coverage report                           |
| `npm run test:e2e`      | Playwright journeys on desktop and mobile                 |
| `npm run build`         | Server bundle and web app, stamped with version and build |
| `npm run build:static`  | The static demo with the sample data                      |
| `npm run sample-bill`   | Regenerates the fictional sample PDF bills                |

## CI/CD, versions and builds

- **Every push and pull request:** formatting, lint, typecheck and a dependency audit;
  unit and Postgres integration tests with coverage; a server build that is
  smoke-tested; Playwright journeys; and a container build that is started and probed.
  CodeQL scans the code and the workflows; Dependabot keeps dependencies current.
- **Every push to `main`:** the static demo is deployed to GitHub Pages.
- **Every new version on `main`:** when `package.json` carries a version that has no
  tag yet, the Release workflow runs the checks again, creates the `v1.2.3` tag, and
  publishes a GitHub release with the server bundle, the static demo, the scrapers
  package, `SHA256SUMS` and build provenance, plus a multi-arch image on
  `ghcr.io/lobojoel2003/ratecall` tagged `1.2.3`, `1.2`, `1` and `latest`. Pushing a
  `v*.*.*` tag by hand does the same.
- **Versions** follow [Semantic Versioning](https://semver.org/) and every package
  shares one version. **Build numbers** are the CI run number; with the commit they are
  shown in the site footer, at `/api/health`, by `ratecall-server version` and in the
  image labels.

To cut a release:

```bash
npm run version:bump -- minor
```

then fill in the new section of [CHANGELOG.md](CHANGELOG.md), commit and merge to
`main`. The release, its tag and the image follow automatically.

## Contributing

Corrections to case data are as valuable as code. See [CONTRIBUTING.md](CONTRIBUTING.md)
for how to add a rate case, write a scraper adapter for your state, or work on the app.

## License

Ratecall is free software. The web app, server and core library are licensed under the
[GNU Affero General Public License v3.0 or later](LICENSE). The scrapers in
[`packages/scrapers`](packages/scrapers) are licensed under the
[Apache License 2.0](packages/scrapers/LICENSE). Ratecall is not affiliated with any
utility or regulator; always confirm dates on the commission's own docket.

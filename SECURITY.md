# Security policy

## Supported versions

Security fixes are made for the latest minor release. Container images are rebuilt
for each release; use the newest tag.

## Reporting a vulnerability

Please report vulnerabilities privately through
[GitHub security advisories](https://github.com/lobojoel2003/Ratecall/security/advisories/new),
not in a public issue. Include the version (shown at `/api/health`), what an attacker
could do, and steps to reproduce. You should hear back within a week.

## Design notes

- Uploaded bills are parsed in the browser and are never sent to the server.
- The server stores only what alerts need: the case, the email address and a random
  token. Tokens are 192-bit, single-purpose, and confirmations and cancellations need
  a button press so link scanners cannot act on them.
- Responses carry a strict Content Security Policy, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy` and HSTS. API bodies are size-limited and
  alert sign-ups are rate limited.
- The container runs as an unprivileged user. Dependencies are audited in CI and kept
  current by Dependabot; CodeQL scans every change.

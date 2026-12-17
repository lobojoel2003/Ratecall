import { Page } from '../components/Layout.tsx';

export function About() {
  return (
    <Page>
      <article className="wrap section prose">
        <p className="eyebrow">How it works</p>
        <h1>Rate cases are public. Ratecall makes them usable.</h1>
        <p className="lede">
          When an electric or gas utility wants to raise rates, it asks a state commission for
          permission. There is a public docket, hearings and a comment period, but few customers
          know when or how to take part. Ratecall closes that gap.
        </p>
        <h2>What Ratecall does</h2>
        <ul>
          <li>
            <strong>Finds your case.</strong> Your ZIP code maps to the utilities that serve it and
            their pending requests.
          </li>
          <li>
            <strong>Explains it.</strong> How much the utility wants, what the money is for and what
            the jargon means.
          </li>
          <li>
            <strong>Estimates your bill.</strong> Using the utility’s current and proposed prices
            for your rate class, with your own usage if you add a bill.
          </li>
          <li>
            <strong>Gets you there in time.</strong> Live countdowns to the hearing and the comment
            deadline, a guided comment in your own words, and calendar reminders.
          </li>
          <li>
            <strong>Tells you how it ends.</strong> A docket watcher emails you when a settlement,
            recommended decision or final order is filed.
          </li>
        </ul>
        <h2>Your privacy</h2>
        <p>
          Bills are read inside your browser with pdf.js. The file, your account number and your
          address never leave your device; Ratecall only reads the energy used, the billing period
          and the rate class. Alert emails use double opt-in and every message has a one-click
          unsubscribe link. Ratecall has no ads and no trackers.
        </p>
        <h2>Where the data comes from</h2>
        <p>
          Case details are curated from each commission’s public docket and checked against the
          utility’s own filing. Polite scrapers then watch the docket for new filings. Always
          confirm deadlines on the commission’s website before relying on them.
        </p>
        <h2>Estimates, not bills</h2>
        <p>
          The estimate covers the base-rate charges in the case for your rate class. Taxes, fuel and
          supply charges, and riders outside the case are not included, and the commission may
          approve less than the utility asked for.
        </p>
        <h2>Open source</h2>
        <p>
          The web app is licensed under the AGPL-3.0; the scrapers are Apache-2.0 so commissions,
          newsrooms and advocates can reuse them.{' '}
          <a href="https://github.com/lobojoel2003/Ratecall">Contribute on GitHub</a>.
        </p>
      </article>
    </Page>
  );
}

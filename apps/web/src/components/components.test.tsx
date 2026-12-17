import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { demoDataset, findCase } from '@ratecall/core';
import { StaticClient, type RatecallClient } from '../lib/api.ts';
import { ClientContext } from '../lib/client-context.ts';
import { BillEstimator } from './BillEstimator.tsx';
import { CommentWizard } from './CommentWizard.tsx';
import { WatchPanel } from './WatchPanel.tsx';

const data = demoDataset();
const cedar = findCase(data, 'cedar-hollow-electric-2026')!;
const keystone = findCase(data, 'keystone-hearth-2026')!;

const BILL_TEXT = `Cedar Hollow Electric
Service Period: 10/02/2026 - 11/01/2026 (30 days)
Rate Schedule: SGS - Small General Service
Total kWh Used 2,000`;

describe('BillEstimator', () => {
  it('shows the typical home first and updates with my usage', async () => {
    const user = userEvent.setup();
    const onImpact = vi.fn();
    render(<BillEstimator detail={cedar} onImpact={onImpact} />);
    expect(screen.getByText('+$16.50')).toBeInTheDocument();
    expect(onImpact).toHaveBeenLastCalledWith(expect.objectContaining({ monthlyChange: 16.5 }));

    const input = screen.getByLabelText(/Energy used in a month/);
    await user.clear(input);
    await user.type(input, '500');
    // 5.50 fixed + 500 × 0.011
    expect(screen.getByText('+$11.00')).toBeInTheDocument();
    expect(
      screen.getByText(/\$5\.50 of the change is a higher fixed monthly charge/),
    ).toBeInTheDocument();
  });

  it('reads a bill on the device and picks the matching rate class', async () => {
    const user = userEvent.setup();
    const readPdf = vi.fn(async () => BILL_TEXT);
    render(<BillEstimator detail={cedar} readPdf={readPdf} />);
    const file = new File(['%PDF-1.7 fake'], 'my-bill.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText('Upload a bill (PDF)'), file);
    await waitFor(() => expect(screen.getByText('my-bill.pdf')).toBeInTheDocument());
    expect(readPdf).toHaveBeenCalledOnce();
    expect(screen.getByLabelText(/Energy used in 30 days/)).toHaveValue('2000');
    expect(screen.getByLabelText('Rate class')).toHaveValue('SGS');
    expect(screen.getByText('Total kWh Used 2,000')).toBeInTheDocument();
  });

  it('explains when a PDF has no text', async () => {
    const user = userEvent.setup();
    render(<BillEstimator detail={cedar} readPdf={async () => '   '} />);
    await user.upload(
      screen.getByLabelText('Upload a bill (PDF)'),
      new File(['x'], 'scan.pdf', { type: 'application/pdf' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/no text we can read/);
  });

  it('warns when the bill is for the other service', async () => {
    const user = userEvent.setup();
    render(<BillEstimator detail={keystone} readPdf={async () => BILL_TEXT} />);
    await user.upload(
      screen.getByLabelText('Upload a bill (PDF)'),
      new File(['x'], 'bill.pdf', { type: 'application/pdf' }),
    );
    expect(
      await screen.findByText(/looks like an electric bill, but this case is about gas/),
    ).toBeInTheDocument();
  });
});

describe('CommentWizard', () => {
  it('builds a comment from my answers and blocks sending without a name', async () => {
    const user = userEvent.setup();
    render(<CommentWizard detail={cedar} monthlyChange={16.5} />);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByLabelText('I run a small business'));
    await user.type(
      screen.getByLabelText(/How would the increase affect your business/),
      'my bakery runs two ovens all day',
    );
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByLabelText('Lower the profit the utility can earn'));
    await user.click(screen.getByRole('button', { name: 'Review my comment' }));

    const text = screen.getByLabelText(/Your comment/) as HTMLTextAreaElement;
    expect(text.value).toContain('My bakery runs two ovens all day.');
    expect(text.value).toContain('set a lower return on equity');
    expect(text.value).toContain('$16.50 to my monthly bill');
    expect(screen.getByText(/Add your name/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy text' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await user.type(screen.getByLabelText('Your name'), 'Sam Baker');
    for (const name of ['Next', 'Next', 'Review my comment']) {
      await user.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByRole('button', { name: 'Copy text' })).toBeEnabled();
    expect((screen.getByLabelText(/Your comment/) as HTMLTextAreaElement).value).toMatch(
      /Sam Baker$/,
    );
    expect(screen.getByText(/This is a sample case/)).toBeInTheDocument();
  });

  it('offers the commission form and email when a real case has them', async () => {
    const user = userEvent.setup();
    const real = {
      ...cedar,
      isDemo: false,
      commentUrl: 'https://commission.example.gov/comment',
      commentEmail: 'comments@commission.example.gov',
    };
    render(<CommentWizard detail={real} />);
    await user.type(screen.getByLabelText('Your name'), 'Sam Baker');
    for (const name of ['Next', 'Next', 'Review my comment']) {
      await user.click(screen.getByRole('button', { name }));
    }
    expect(screen.getByRole('link', { name: 'Copy and open the comment form' })).toHaveAttribute(
      'href',
      real.commentUrl,
    );
    expect(
      screen.getByRole('link', { name: 'Email it to the commission' }).getAttribute('href'),
    ).toMatch(/^mailto:comments@commission\.example\.gov\?subject=/);
  });
});

describe('WatchPanel', () => {
  function renderWith(client: RatecallClient) {
    return render(
      <ClientContext.Provider value={client}>
        <WatchPanel detail={cedar} />
      </ClientContext.Provider>,
    );
  }

  it('signs up for alerts through the server', async () => {
    const user = userEvent.setup();
    const watch = vi.fn(async () => ({ status: 'pending' as const }));
    renderWith({ ...new StaticClient(), mode: 'server', watch } as unknown as RatecallClient);
    await user.type(screen.getByLabelText(/Email me/), 'me@example.org');
    await user.click(screen.getByRole('button', { name: 'Watch this docket' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/Check your inbox/);
    expect(watch).toHaveBeenCalledWith('cedar-hollow-electric-2026', 'me@example.org');
  });

  it('validates the address and explains when alerts are unavailable', async () => {
    const user = userEvent.setup();
    renderWith(new StaticClient());
    await user.type(screen.getByLabelText(/Email me/), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Watch this docket' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');
    await user.clear(screen.getByLabelText(/Email me/));
    await user.type(screen.getByLabelText(/Email me/), 'me@example.org');
    await user.click(screen.getByRole('button', { name: 'Watch this docket' }));
    const status = await screen.findByRole('status');
    expect(within(status).getByText(/need a Ratecall server/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Docket feed/ })).not.toBeInTheDocument();
  });
});

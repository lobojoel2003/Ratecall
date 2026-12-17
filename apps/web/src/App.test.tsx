import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App.tsx';
import { StaticClient } from './lib/api.ts';

function go(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

describe('App', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('walks from the home page to a case', async () => {
    window.location.hash = '#/';
    render(<App client={new StaticClient()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('You get a say');
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    expect(await screen.findByText('Comment periods closing soon')).toBeInTheDocument();
    expect(screen.getByText(/v\d+\.\d+\.\d+ · build/)).toBeInTheDocument();

    go('#/zip/27601');
    expect(
      await screen.findByRole('heading', { name: 'Your utility has an open rate case' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Cedar Hollow Electric wants \$612 million more a year/ }),
    ).toBeInTheDocument();

    go('#/case/cedar-hollow-electric-2026');
    const headline = await screen.findByRole('heading', { level: 1 });
    expect(headline).toHaveTextContent(
      'Cedar Hollow Electric wants $612 million more a year. For a typical home that is about $16.50 a month.',
    );
    expect(
      screen.getByRole('region', { name: /^Written comments due: 1[89] days/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: /^Next public hearing: 1[12] days/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/This utility, its docket and its numbers are fictional/),
    ).toBeInTheDocument();
  });

  it('handles a ZIP with no case, unknown cases and unknown pages', async () => {
    window.location.hash = '#/zip/99501';
    render(<App client={new StaticClient()} />);
    expect(
      await screen.findByRole('heading', { name: 'No open rate case found yet' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Regulatory Commission of Alaska' })).toHaveAttribute(
      'href',
      'https://rca.alaska.gov',
    );

    go('#/case/missing');
    expect(
      await screen.findByRole('heading', { name: 'We could not find that rate case' }),
    ).toBeInTheDocument();

    go('#/nowhere');
    expect(
      await screen.findByRole('heading', { name: 'That page does not exist' }),
    ).toBeInTheDocument();
  });

  it('says when comments have closed', async () => {
    window.location.hash = '#/case/front-range-ember-2026';
    render(<App client={new StaticClient()} />);
    expect(await screen.findByText(/The window for written comments closed/)).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: /^Written comments due: comment period closed/ }),
    ).toBeInTheDocument();
  });
});

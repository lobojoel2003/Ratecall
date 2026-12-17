import { expect, test } from '@playwright/test';

test('a household finds its case, estimates its bill and drafts a comment', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('You get a say');
  await page.getByLabel('Your ZIP code').fill('27601');
  await page.getByRole('button', { name: 'Find my rate case' }).click();

  await expect(
    page.getByRole('heading', { name: 'Your utility has an open rate case' }),
  ).toBeVisible();
  await page.getByRole('link', { name: /Cedar Hollow Electric wants \$612 million/ }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Cedar Hollow Electric wants $612 million more a year. For a typical home that is about $16.50 a month.',
  );
  await expect(
    page.getByRole('region', { name: /^Written comments due: 1[89] days/ }),
  ).toBeVisible();

  // The sample PDF is parsed by pdf.js in the browser.
  await page.getByRole('button', { name: 'Try a sample bill' }).click();
  await expect(page.locator('.bill-readout')).toContainText('1,124 kWh');
  await expect(page.locator('.estimator__big')).toContainText('+$18.04');

  await page.getByLabel('Your name').fill('Jordan Example');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('My bills are already hard to pay').check();
  await page
    .getByLabel(/What would a higher bill mean/)
    .fill('we already skip things to pay the power bill in summer');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Review my comment' }).click();
  const comment = page.getByLabel(/Your comment/);
  await expect(comment).toHaveValue(/Docket E-41, Sub 1187/);
  await expect(comment).toHaveValue(/about \$18\.04 to my monthly bill/);
  await expect(comment).toHaveValue(/We already skip things to pay the power bill in summer\./);

  expect(errors).toEqual([]);
});

test('alerts go through double opt-in', async ({ page, request }) => {
  await page.goto('/#/case/mesa-lumen-2026');
  await page.getByLabel(/Email me when/).fill(`e2e-${Date.now()}@example.org`);
  await page.getByRole('button', { name: 'Watch this docket' }).click();
  await expect(page.getByRole('status')).toContainText('Check your inbox');

  const health = await request.get('/api/health');
  expect(await health.json()).toMatchObject({ status: 'ok', store: 'memory' });
});

test('security headers are set', async ({ request }) => {
  const response = await request.get('/');
  expect(response.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(response.headers()['x-content-type-options']).toBe('nosniff');
});

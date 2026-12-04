import { expect, test } from '@playwright/test';

test('end-to-end: signup, group, invite, two-context realtime event sync', async ({
  browser,
}) => {
  const ctx1 = await browser.newContext();
  const ctx2 = await browser.newContext();
  const page1 = await ctx1.newPage();
  const page2 = await ctx2.newPage();

  const ts = Date.now();
  await page1.goto('/signup');
  await page1.getByLabel('Display name').fill('Alice');
  await page1.getByLabel('Email').fill(`alice_${ts}@example.com`);
  await page1.getByLabel('Password (min 8 chars)').fill('password123');
  await page1.getByRole('button', { name: 'Create account' }).click();

  await expect(page1.getByText('All Groups Dashboard')).toBeVisible();

  await page1.getByRole('button', { name: 'Create group' }).click();
  await page1.getByLabel('Group name').fill('E2E Crew');
  await page1.getByRole('button', { name: 'Create group' }).last().click();

  await expect(page1.getByRole('heading', { name: 'E2E Crew' })).toBeVisible();

  await page1.getByRole('link', { name: 'Settings' }).click();
  await page1.getByRole('button', { name: 'Generate invite link' }).click();
  const codeText = await page1.locator('span.font-mono').first().innerText();

  // User 2 signs up and joins via invite code
  await page2.goto(`/join/${codeText}`);
  await page2.getByRole('button', { name: 'Create account & join' }).click();
  await page2.getByLabel('Display name').fill('Bob');
  await page2.getByLabel('Email').fill(`bob_${ts}@example.com`);
  await page2.getByLabel('Password (min 8 chars)').fill('password123');
  await page2.getByRole('button', { name: 'Create account' }).click();

  await expect(page2.getByRole('heading', { name: 'E2E Crew' })).toBeVisible();

  // User 1 adds an event; User 2 sees it live
  await page1.getByRole('link', { name: 'Calendar' }).click();
  await page1.getByRole('button', { name: 'Add event' }).click();
  await page1.getByLabel('Title').fill('Realtime Hack');
  await page1.getByRole('button', { name: 'Create event' }).click();

  await expect(page2.getByText('Realtime Hack')).toBeVisible({ timeout: 5000 });

  await ctx1.close();
  await ctx2.close();
});

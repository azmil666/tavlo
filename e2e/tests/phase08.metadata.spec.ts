import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 08 Milestone 2 — Page Metadata UI E2E', () => {
  test('creates tags inline, assigns/removes tags and collections, persists across reload, and passes Axe', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p8-meta-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase08-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    // Seed two collections via authenticated API session (since Collection creation UI is Milestone 3)
    await page.evaluate(async () => {
      const headers = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      await fetch('/api/v1/collections', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ name: 'Editorial Guides' }),
      });
      await fetch('/api/v1/collections', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ name: 'Reading Notes' }),
      });
    });

    await page.reload();
    await expect(page.getByLabel('Page title')).toHaveValue('Welcome to Tavlo');

    const metadata = page.getByLabel('Page metadata');
    await expect(metadata).toBeVisible();

    // Create tag inline and assign
    await metadata.getByRole('button', { name: 'Add tag' }).click();
    await metadata.getByLabel('Filter or create tag').fill('Architecture');
    await metadata.getByRole('button', { name: 'Create "Architecture"' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag Architecture' })).toBeVisible();

    // Create a second tag inline
    await metadata.getByLabel('Filter or create tag').fill('Systems');
    await metadata.getByRole('button', { name: 'Create "Systems"' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag Systems' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Assign both collections
    await metadata.getByRole('button', { name: 'Add to collection' }).click();
    await metadata.getByRole('option', { name: /Editorial Guides/ }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Editorial Guides' }),
    ).toBeVisible();
    await metadata.getByRole('option', { name: /Reading Notes/ }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Reading Notes' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);

    // Remove one tag and one collection, then reload to confirm persistence
    await metadata.getByRole('button', { name: 'Remove tag Systems' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag Systems' })).toBeHidden();

    await metadata.getByRole('button', { name: 'Remove from collection Reading Notes' }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Reading Notes' }),
    ).toBeHidden();

    await page.reload();
    await expect(metadata.getByRole('button', { name: 'Remove tag Architecture' })).toBeVisible();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Editorial Guides' }),
    ).toBeVisible();
    await expect(metadata.getByRole('button', { name: 'Remove tag Systems' })).toBeHidden();
  });

  test('metadata strip remains usable at 375px mobile width without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const email = `p8-mobile-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase08-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const metadata = page.getByLabel('Page metadata');
    await metadata.getByRole('button', { name: 'Add tag' }).click();
    await metadata.getByLabel('Filter or create tag').fill('Long Mobile Tag Name Example');
    await metadata.getByRole('button', { name: 'Create "Long Mobile Tag Name Example"' }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove tag Long Mobile Tag Name Example' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});

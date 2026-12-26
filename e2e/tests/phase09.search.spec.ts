import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 09 Milestone 3 — Dedicated Search Page E2E', () => {
  test('unauthenticated user is redirected from /app/search to /login', async ({ page }) => {
    await page.goto('/app/search');
    await expect(page).toHaveURL(/\/login/);
  });

  test('searches workspace pages, applies tag & collection filters, navigates to results, and works at 375px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p9-search-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase09-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    // Create a collection first
    await page.goto('/app/collections');
    await page.getByRole('button', { name: 'New collection' }).click();
    await page.getByLabel('Name').fill('Architecture');
    await page.getByRole('dialog').getByRole('button', { name: 'Create collection' }).click();
    await expect(page.getByText('Architecture')).toBeVisible();

    // Go back to workspace and create two searchable pages
    await page.getByRole('link', { name: 'Back to workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
    await sidebar.getByRole('button', { name: 'New page' }).click();
    const titleInput = page.getByLabel('Page title');
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Postgres Search Index');
    await titleInput.press('Enter');
    const editor = page.locator('.ProseMirror');
    await editor.click();
    await editor.fill('Weighted GIN search vector for rapid full-text retrieval.');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect(sidebar.getByText('Postgres Search Index')).toBeVisible();

    // Tag and add to collection
    const metadata = page.getByLabel('Page metadata');
    await metadata.getByRole('button', { name: 'Add tag' }).click();
    await metadata.getByLabel('Filter or create tag').fill('Database');
    await metadata.getByRole('button', { name: 'Create "Database"' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag Database' })).toBeVisible();
    await page.keyboard.press('Escape');

    await metadata.getByRole('button', { name: 'Add to collection' }).click();
    await metadata.getByRole('option', { name: /Architecture/ }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Architecture' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // Create a second page without the tag/collection
    await sidebar.getByRole('button', { name: 'New page' }).click();
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Unfiltered Retrieval Note');
    await titleInput.press('Enter');
    await editor.click();
    await editor.fill('General retrieval notes without taxonomy filters.');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect(sidebar.getByText('Unfiltered Retrieval Note')).toBeVisible();

    // Open /app/search and verify initial recent pages
    await page.goto('/app/search');
    await expect(page.getByRole('heading', { name: 'Recent pages' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Postgres Search Index/ })).toBeVisible();

    // Search by keyword
    const searchInput = page.getByLabel('Search pages');
    await searchInput.fill('retrieval');
    await expect(page).toHaveURL(/\/app\/search\?q=retrieval/);
    await expect(page.getByRole('link', { name: /Postgres Search Index/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Unfiltered Retrieval Note/ })).toBeVisible();

    // Apply tag filter and collection filter
    await page.getByLabel('Filter by tag').selectOption({ label: 'Database (1)' });
    await expect(page).toHaveURL(/tagId=/);
    await expect(page.getByRole('link', { name: /Postgres Search Index/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Unfiltered Retrieval Note/ })).toHaveCount(0);

    await page.getByLabel('Filter by collection').selectOption({ label: 'Architecture (1)' });
    await expect(page).toHaveURL(/collectionId=/);
    await expect(page.getByRole('link', { name: /Postgres Search Index/ })).toBeVisible();

    // Reload directly to verify URL state restoration
    await page.reload();
    await expect(page.getByLabel('Search pages')).toHaveValue('retrieval');
    await expect(page.getByRole('link', { name: /Postgres Search Index/ })).toBeVisible();

    // Axe accessibility check on desktop
    const axeDesktop = await new AxeBuilder({ page }).analyze();
    expect(axeDesktop.violations).toEqual([]);

    // 375px mobile responsive check with zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);

    // Click result to navigate to page
    await page.getByRole('link', { name: /Postgres Search Index/ }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    await expect(page.getByLabel('Page title')).toHaveValue('Postgres Search Index');
  });
});

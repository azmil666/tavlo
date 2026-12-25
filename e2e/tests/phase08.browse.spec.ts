import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 08 Milestone 3 — Browse Views & Sidebar Navigation E2E', () => {
  test('unauthenticated user is redirected from /app/collections and /app/tags/:id to /login', async ({
    page,
  }) => {
    await page.goto('/app/collections');
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/app/tags/00000000-0000-4000-8000-000000000000');
    await expect(page).toHaveURL(/\/login/);
  });

  test('manages collections and tags via sidebar and browse views while preserving member pages on delete', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p8-browse-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase08-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    const welcomeUrl = page.url();

    // Create a tag on Welcome to Tavlo
    const metadata = page.getByLabel('Page metadata');
    await metadata.getByRole('button', { name: 'Add tag' }).click();
    await metadata.getByLabel('Filter or create tag').fill('Foundations');
    await metadata.getByRole('button', { name: 'Create "Foundations"' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag Foundations' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Expand collapsed-by-default Tags section in sidebar and navigate to /app/tags/:id
    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
    const tagsSection = sidebar.getByRole('region', { name: 'Tags' });
    const tagsToggle = tagsSection.getByRole('button', { name: /Tags/ });
    await expect(tagsToggle).toHaveAttribute('aria-expanded', 'false');
    await tagsToggle.click();
    await expect(tagsToggle).toHaveAttribute('aria-expanded', 'true');
    await tagsSection.getByRole('link', { name: /Foundations/ }).click();

    await expect(page).toHaveURL(/\/app\/tags\/.+/);
    await expect(page.getByRole('heading', { name: '#Foundations' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Welcome to Tavlo/ })).toBeVisible();

    const axeTag = await new AxeBuilder({ page }).analyze();
    expect(axeTag.violations).toEqual([]);

    // Navigate back to Welcome to Tavlo from Tag detail
    await page.getByRole('link', { name: /Welcome to Tavlo/ }).click();
    await expect(page).toHaveURL(welcomeUrl);

    // Navigate to Collections index via sidebar Manage link
    await sidebar
      .getByRole('region', { name: 'Collections' })
      .getByRole('link', { name: 'Manage' })
      .click();
    await expect(page).toHaveURL(/\/app\/collections$/);
    await expect(page.getByText('No collections yet')).toBeVisible();

    // Create collection
    await page.getByRole('button', { name: 'Create collection' }).click();
    await page.getByLabel('Collection name').fill('Core Reading');
    await page.getByLabel('Description (optional)').fill('Essential notes');
    await page.getByRole('dialog').getByRole('button', { name: 'Create collection' }).click();
    await expect(page.getByRole('link', { name: /Core Reading/ })).toBeVisible();

    // Duplicate collection name rejected with 409 message
    await page.getByRole('button', { name: 'New collection' }).click();
    await page.getByLabel('Collection name').fill('core reading');
    await page.getByRole('dialog').getByRole('button', { name: 'Create collection' }).click();
    await expect(page.getByText(/already exists/i)).toBeVisible();
    await page.keyboard.press('Escape');

    const axeCols = await new AxeBuilder({ page }).analyze();
    expect(axeCols.violations).toEqual([]);

    // Open collection detail -> rename & edit description
    await page.getByRole('link', { name: /Core Reading/ }).click();
    await expect(page).toHaveURL(/\/app\/collections\/.+/);
    await expect(page.getByText('No pages in this collection')).toBeVisible();

    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Collection name').fill('Curated Guides');
    await page.getByLabel('Description (optional)').fill('Updated description');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('heading', { name: 'Curated Guides' })).toBeVisible();
    await expect(page.getByText('Updated description')).toBeVisible();

    // Go back to Welcome to Tavlo, assign to Curated Guides, open via sidebar, verify member page, then delete collection
    await page.goto(welcomeUrl);
    await metadata.getByRole('button', { name: 'Add to collection' }).click();
    await metadata.getByRole('option', { name: /Curated Guides/ }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Curated Guides' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    await sidebar
      .getByRole('region', { name: 'Collections' })
      .getByRole('link', { name: /Curated Guides/ })
      .click();
    await expect(page.getByRole('link', { name: /Welcome to Tavlo/ })).toBeVisible();

    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete collection' }).click();
    await expect(page).toHaveURL(/\/app\/collections$/);

    // Delete tag and confirm Welcome to Tavlo still exists
    await page.goto(welcomeUrl);
    await expect(page.getByLabel('Page title')).toHaveValue('Welcome to Tavlo');
    await tagsToggle.click();
    await tagsSection.getByRole('link', { name: /Foundations/ }).click();
    await page.getByRole('button', { name: 'Delete tag' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete tag' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    await expect(page.getByLabel('Page title')).toHaveValue('Welcome to Tavlo');

    // Invalid IDs show proper not-found states
    await page.goto('/app/collections/00000000-0000-4000-8000-000000000000');
    await expect(
      page.getByRole('heading', { name: 'Collection not found', level: 1 }),
    ).toBeVisible();
    await page.goto('/app/tags/00000000-0000-4000-8000-000000000000');
    await expect(page.getByRole('heading', { name: 'Tag not found', level: 1 })).toBeVisible();
  });

  test('browse views and mobile sidebar navigation work at 375px without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const email = `p8-browse-mob-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase08-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    await page.getByRole('button', { name: 'Open navigation sidebar' }).click();
    await page
      .getByRole('dialog', { name: 'Workspace navigation drawer' })
      .getByRole('link', { name: 'Manage' })
      .click();
    await expect(page).toHaveURL(/\/app\/collections$/);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});

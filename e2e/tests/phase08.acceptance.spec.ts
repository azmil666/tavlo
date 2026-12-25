import { expect, test } from '@playwright/test';

test.describe('Phase 08 Milestone 4 — Full Acceptance Workflows E2E', () => {
  test('verifies multiple tag/collection associations, independent deletion, and trash/restore lifecycle', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p8-accept-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase08-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    // Create two collections via /app/collections
    await page.goto('/app/collections');
    await page.getByRole('button', { name: 'Create collection' }).click();
    await page.getByLabel('Collection name').fill('Col Alpha');
    await page.getByRole('dialog').getByRole('button', { name: 'Create collection' }).click();
    await expect(page.getByRole('link', { name: /Col Alpha/ })).toBeVisible();

    await page.getByRole('button', { name: 'New collection' }).click();
    await page.getByLabel('Collection name').fill('Col Beta');
    await page.getByRole('dialog').getByRole('button', { name: 'Create collection' }).click();
    await expect(page.getByRole('link', { name: /Col Beta/ })).toBeVisible();

    await page.getByRole('link', { name: 'Back to workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    const welcomeUrl = page.url();

    // Workflow C: Assign 2 tags + 2 collections to Welcome to Tavlo
    const metadata = page.getByLabel('Page metadata');
    await metadata.getByRole('button', { name: 'Add tag' }).click();
    await metadata.getByLabel('Filter or create tag').fill('TagOne');
    await metadata.getByRole('button', { name: 'Create "TagOne"' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag TagOne' })).toBeVisible();

    await metadata.getByLabel('Filter or create tag').fill('TagTwo');
    await metadata.getByRole('button', { name: 'Create "TagTwo"' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag TagTwo' })).toBeVisible();
    await page.keyboard.press('Escape');

    await metadata.getByRole('button', { name: 'Add to collection' }).click();
    await metadata.getByRole('option', { name: /Col Alpha/ }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Col Alpha' }),
    ).toBeVisible();
    await metadata.getByRole('option', { name: /Col Beta/ }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Col Beta' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // Create a second page so trashing Welcome to Tavlo keeps workspace non-empty
    await page
      .getByRole('complementary', { name: 'Workspace navigation' })
      .getByRole('button', { name: 'New page' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Untitled');

    // Workflow E: Trash Welcome to Tavlo -> excluded from Col Alpha and TagOne browse views
    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
    await sidebar.getByRole('button', { name: 'Actions for Welcome to Tavlo' }).click();
    await page.getByRole('menuitem', { name: 'Move to Trash' }).click();

    await sidebar
      .getByRole('region', { name: 'Collections' })
      .getByRole('link', { name: /Col Alpha/ })
      .click();
    await expect(page.getByText('No pages in this collection')).toBeVisible();

    // Restore Welcome to Tavlo from Trash -> associations and browse views are restored
    await page.goto('/app/trash');
    await page.getByRole('button', { name: 'Restore' }).click();
    await page.goto(welcomeUrl);
    await expect(metadata.getByRole('button', { name: 'Remove tag TagOne' })).toBeVisible();
    await expect(metadata.getByRole('button', { name: 'Remove tag TagTwo' })).toBeVisible();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Col Alpha' }),
    ).toBeVisible();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Col Beta' }),
    ).toBeVisible();

    // Deleting TagTwo leaves TagOne and both collections intact; deleting Col Beta leaves Col Alpha and TagOne intact
    await sidebar
      .getByRole('region', { name: 'Tags' })
      .getByRole('button', { name: /Tags/ })
      .click();
    await sidebar
      .getByRole('region', { name: 'Tags' })
      .getByRole('link', { name: /TagTwo/ })
      .click();
    await page.getByRole('button', { name: 'Delete tag' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete tag' }).click();

    await page.goto(welcomeUrl);
    await expect(metadata.getByRole('button', { name: 'Remove tag TagOne' })).toBeVisible();
    await expect(metadata.getByRole('button', { name: 'Remove tag TagTwo' })).toBeHidden();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Col Alpha' }),
    ).toBeVisible();

    await sidebar
      .getByRole('region', { name: 'Collections' })
      .getByRole('link', { name: /Col Beta/ })
      .click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete collection' }).click();

    await page.goto(welcomeUrl);
    await expect(metadata.getByRole('button', { name: 'Remove tag TagOne' })).toBeVisible();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Col Alpha' }),
    ).toBeVisible();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Col Beta' }),
    ).toBeHidden();
  });
});

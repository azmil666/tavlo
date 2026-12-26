import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 12 Milestone 3 — Journey 6: Organization & Discovery', () => {
  test('creates tag and collection, assigns them to a page, browses both, and opens the page via Cmd/Ctrl+K Command Palette', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p12-j6-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase12-journey6-pass');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });

    // Create two pages so discovery must actually filter
    await sidebar.getByRole('button', { name: 'New page' }).click();
    const titleInput = page.getByLabel('Page title');
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Kyoto Field Guide');
    await titleInput.press('Enter');

    const editor = page.locator('.ProseMirror');
    await editor.click();
    await editor.fill('Moss temple cedar notes.');
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });
    const kyotoUrl = page.url();

    await sidebar.getByRole('button', { name: 'New page' }).click();
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Osaka Street Food');
    await titleInput.press('Enter');
    await editor.click();
    await editor.fill('Takoyaki market guide.');
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    // Create a collection via /app/collections
    await sidebar
      .getByRole('region', { name: 'Collections' })
      .getByRole('link', { name: 'Manage' })
      .click();
    await expect(page).toHaveURL(/\/app\/collections$/);
    await page.getByRole('button', { name: 'Create collection' }).click();
    await page.getByLabel('Collection name').fill('Japan Research');
    await page.getByRole('dialog').getByRole('button', { name: 'Create collection' }).click();
    await expect(page.getByRole('link', { name: /Japan Research/ })).toBeVisible();

    // Return to Kyoto Field Guide and assign a new tag + the collection
    await page.goto(kyotoUrl);
    await expect(page.getByLabel('Page title')).toHaveValue('Kyoto Field Guide');

    const metadata = page.getByLabel('Page metadata');
    await metadata.getByRole('button', { name: 'Add tag' }).click();
    await metadata.getByLabel('Filter or create tag').fill('field-notes');
    await metadata.getByRole('button', { name: 'Create "field-notes"' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag field-notes' })).toBeVisible();
    await page.keyboard.press('Escape');

    await metadata.getByRole('button', { name: 'Add to collection' }).click();
    await metadata.getByRole('option', { name: /Japan Research/ }).click();
    await expect(
      metadata.getByRole('button', { name: 'Remove from collection Japan Research' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');

    // Browse the tag via sidebar
    const tagsSection = sidebar.getByRole('region', { name: 'Tags' });
    await tagsSection.getByRole('button', { name: /Tags/ }).click();
    await tagsSection.getByRole('link', { name: /field-notes/ }).click();
    await expect(page).toHaveURL(/\/app\/tags\/.+/);
    await expect(page.getByRole('link', { name: /Kyoto Field Guide/ })).toBeVisible();

    // Browse the collection via /app/collections
    await page.goto('/app/collections');
    await page.getByRole('link', { name: /Japan Research/ }).click();
    await expect(page).toHaveURL(/\/app\/collections\/.+/);
    await expect(page.getByRole('link', { name: /Kyoto Field Guide/ })).toBeVisible();

    // Open Command Palette using Cmd/Ctrl+K from a non-editable control and search
    await page.getByRole('link', { name: /All collections/i }).focus();
    await page.keyboard.press('ControlOrMeta+k');

    const palette = page.getByRole('dialog', { name: 'Command Palette' });
    await expect(palette).toBeVisible();
    const combobox = palette.getByRole('combobox', { name: 'Search workspace pages' });
    await expect(combobox).toBeFocused();
    await combobox.fill('cedar');

    await expect(palette.getByRole('option')).toHaveCount(1);
    await expect(palette.getByRole('option', { name: /Kyoto Field Guide/ })).toBeVisible();

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations).toEqual([]);

    // Open the result and verify navigation
    await combobox.press('Enter');
    await expect(palette).toHaveCount(0);
    await expect(page).toHaveURL(kyotoUrl);
    await expect(page.getByLabel('Page title')).toHaveValue('Kyoto Field Guide');
    await expect(page.locator('.ProseMirror')).toContainText('Moss temple cedar notes.');
  });
});

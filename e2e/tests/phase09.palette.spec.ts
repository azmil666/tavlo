import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 09 Milestone 4 — Global Command Palette E2E', () => {
  test('opens via keyboard shortcut, navigates with ArrowDown/Enter, dismisses with Escape, links to /app/search, and passes Axe + 375px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p9-palette-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase09-palette-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });

    // Create two searchable pages
    await sidebar.getByRole('button', { name: 'New page' }).click();
    const titleInput = page.getByLabel('Page title');
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Kyoto Travel Notes');
    await titleInput.press('Enter');
    const editor = page.locator('.ProseMirror');
    await editor.click();
    await editor.fill('Morning walk through bamboo groves.');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect(sidebar.getByText('Kyoto Travel Notes')).toBeVisible();

    await sidebar.getByRole('button', { name: 'New page' }).click();
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('System Architecture');
    await titleInput.press('Enter');
    await editor.click();
    await editor.fill('PostgreSQL full-text search index notes.');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect(sidebar.getByText('System Architecture')).toBeVisible();

    // Shortcut is ignored while focused inside an editable control
    await editor.click();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('dialog', { name: 'Command Palette' })).toHaveCount(0);

    // Move focus to a non-editable button and open with ControlOrMeta+k
    await sidebar.getByRole('button', { name: 'New page' }).focus();
    await page.keyboard.press('ControlOrMeta+k');

    const dialog = page.getByRole('dialog', { name: 'Command Palette' });
    await expect(dialog).toBeVisible();

    const searchInput = dialog.getByRole('combobox', { name: 'Search workspace pages' });
    await expect(searchInput).toBeFocused();

    // Verify Axe accessibility while palette is open
    const axeDesktop = await new AxeBuilder({ page }).analyze();
    expect(axeDesktop.violations).toEqual([]);

    // Escape closes the palette
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    // Re-open via sidebar Search workspace button, search, and navigate with Enter
    await sidebar.getByRole('button', { name: /Search workspace/ }).click();
    await expect(dialog).toBeVisible();
    await searchInput.fill('bamboo');
    await expect(dialog.getByRole('option')).toHaveCount(1);
    await expect(dialog.getByRole('option', { name: /Kyoto Travel Notes/ })).toBeVisible();

    await searchInput.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByLabel('Page title')).toHaveValue('Kyoto Travel Notes');

    // Re-open, test ArrowDown + Enter on recent pages, then open full search
    await sidebar.getByRole('button', { name: /Search workspace/ }).click();
    await expect(dialog).toBeVisible();
    const secondOption = dialog.getByRole('option').nth(1);
    await expect(secondOption).toBeVisible();
    const secondOptionText = (await secondOption.textContent()) ?? '';
    const expectedSecondTitle = secondOptionText.includes('System Architecture')
      ? 'System Architecture'
      : 'Kyoto Travel Notes';
    await searchInput.press('ArrowDown');
    await expect(secondOption).toHaveAttribute('aria-selected', 'true');
    await searchInput.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(page.getByLabel('Page title')).toHaveValue(expectedSecondTitle);

    await sidebar.getByRole('button', { name: /Search workspace/ }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('link', { name: /Open full search/ }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/app\/search/);

    // 375px mobile viewport check with palette open and zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('link', { name: 'Back to workspace' }).focus();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(dialog).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });
});

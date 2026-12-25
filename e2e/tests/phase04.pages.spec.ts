import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 04 — Nested Pages, Tree & Trash E2E', () => {
  test('creates nested page, renames it, moves it, soft-deletes it, and restores it from Trash', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p4-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase04-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();

    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    await expect(page.getByRole('treeitem', { name: /Welcome to Tavlo/ })).toBeVisible();

    // 1. Create a root page
    await page
      .getByRole('complementary', { name: 'Workspace navigation' })
      .getByRole('button', { name: 'New page' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Untitled');

    // Rename root page to "Projects"
    await page.getByRole('button', { name: 'Actions for Untitled' }).click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    const rootInput = page.getByLabel('Rename Untitled');
    await rootInput.fill('Projects');
    await rootInput.press('Enter');
    await expect(page.getByRole('treeitem', { name: /Projects/ })).toBeVisible();

    // 2. Create a nested child page under "Projects"
    await page.getByRole('button', { name: 'Add child page to Projects' }).click();
    await expect(page.getByRole('treeitem', { name: /Untitled/ })).toBeVisible();

    // 3. Rename the nested page inline
    await page.getByRole('button', { name: 'Actions for Untitled' }).click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    const childInput = page.getByLabel('Rename Untitled');
    await childInput.fill('Nested Note');
    await childInput.press('Enter');
    await expect(page.getByRole('treeitem', { name: /Nested Note/ })).toBeVisible();

    // 4. Move "Nested Note" to Workspace Root
    await page.getByRole('button', { name: 'Actions for Nested Note' }).click();
    await page.getByRole('menuitem', { name: 'Move to…' }).click();
    const moveDialog = page.getByRole('dialog', { name: 'Move "Nested Note"' });
    await expect(moveDialog).toBeVisible();
    await moveDialog.getByLabel('Destination parent').selectOption('');
    await moveDialog.getByRole('button', { name: 'Move page' }).click();
    await expect(moveDialog).toBeHidden();

    // Confirm it is now at depth 1 (Workspace Root)
    await expect(page.getByRole('treeitem', { name: /Nested Note/ })).toHaveAttribute(
      'aria-level',
      '1',
    );

    // 5. Soft-delete "Nested Note"
    await page.getByRole('button', { name: 'Actions for Nested Note' }).click();
    await page.getByRole('menuitem', { name: 'Move to Trash' }).click();
    await expect(page.getByRole('treeitem', { name: /Nested Note/ })).toBeHidden();

    // 6. Visit /app/trash, check Axe & overflow, and restore "Nested Note"
    await page.goto('/app/trash');
    await expect(page.getByText('Nested Note')).toBeVisible();

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);

    await page.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText('Restored "Nested Note".')).toBeVisible();

    await page.getByRole('link', { name: 'Open restored page →' }).click();
    await expect(page.getByLabel('Page title')).toHaveValue('Nested Note');
  });

  test('sidebar drawer and page tree remain responsive at 375px without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const email = `p4-mobile-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase04-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();

    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    await page.getByRole('button', { name: 'Open navigation sidebar' }).click();
    await expect(page.getByRole('dialog', { name: 'Workspace navigation drawer' })).toBeVisible();
    await expect(page.getByRole('treeitem', { name: /Welcome to Tavlo/ })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});

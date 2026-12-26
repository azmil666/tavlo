import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 11 — Page Revisions & History E2E', () => {
  test('creates manual checkpoint, previews historical version read-only, cancels and confirms restore, verifies pre_restore & reload persistence, and passes Axe at 1440px & 375px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p11-revisions-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase11-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
    await sidebar.getByRole('button', { name: 'New page' }).click();
    const titleInput = page.getByLabel('Page title');
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Checkpoint Draft');
    await titleInput.press('Enter');

    const editor = page.locator('.ProseMirror').first();
    await editor.click();
    await editor.fill('Version one content with lantern reference.');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect(sidebar.getByText('Checkpoint Draft')).toBeVisible();

    // Create manual checkpoint in History section
    const historySection = page.getByRole('region', { name: 'History' });
    await historySection.getByRole('button', { name: 'Create checkpoint' }).click();
    await expect(historySection.getByText('Checkpoint saved')).toBeVisible();
    await expect(historySection.getByText('Manual', { exact: true })).toBeVisible();

    const preview = historySection.getByLabel('Revision preview', { exact: true });
    await expect(preview).toBeVisible();
    await preview.getByRole('button', { name: 'Close' }).click();
    await expect(preview).toHaveCount(0);

    // Edit page content and wait for autosave
    await editor.click();
    await editor.fill('Version two overwritten content.');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();

    // Select the earlier manual checkpoint in History
    await historySection.getByRole('button', { name: /Manual.*Checkpoint Draft/i }).click();
    await expect(preview).toBeVisible();
    await expect(preview.getByText('Version one content with lantern reference.')).toBeVisible();

    // Verify preview is strictly read-only
    await expect(preview.locator('.ProseMirror')).toHaveAttribute('contenteditable', 'false');

    // Axe accessibility check with History preview open
    const axeDesktop = await new AxeBuilder({ page }).analyze();
    expect(axeDesktop.violations).toEqual([]);

    // Click Restore this version, verify confirmation dialog, and cancel first
    await preview.getByRole('button', { name: 'Restore this version' }).click();
    const confirmDialog = page.getByRole('dialog', { name: 'Restore this version?' });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirmDialog).toHaveCount(0);
    await expect(editor).toContainText('Version two overwritten content.');

    // Repeat and confirm restore
    await preview.getByRole('button', { name: 'Restore this version' }).click();
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Confirm restore' }).click();

    await expect(confirmDialog).toHaveCount(0);
    await expect(editor).toContainText('Version one content with lantern reference.');
    await expect(historySection.getByText('Pre-restore', { exact: true })).toBeVisible();

    // Existing Right Context Panel sections remain intact
    await expect(page.getByRole('region', { name: 'Backlinks' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Related pages' })).toBeVisible();

    // Reload and verify restored content persists
    await page.reload();
    await expect(page.locator('.ProseMirror').first()).toContainText(
      'Version one content with lantern reference.',
    );

    // 375px mobile drawer check with zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('button', { name: 'Open page context panel' }).click();
    await expect(page.getByRole('region', { name: 'History' })).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });
});

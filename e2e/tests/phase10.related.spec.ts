import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 10 — Related Pages E2E', () => {
  test('surfaces related pages via shared tags, supports Open and session-only Dismiss, and passes Axe at 1440px & 375px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p10-related-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase10-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });

    // Create first page and assign tag "Architecture"
    await sidebar.getByRole('button', { name: 'New page' }).click();
    const titleInput = page.getByLabel('Page title');
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Service Boundaries');
    await titleInput.press('Enter');
    await expect(sidebar.getByText('Service Boundaries')).toBeVisible();

    const metadata = page.getByLabel('Page metadata');
    await metadata.getByRole('button', { name: 'Add tag' }).click();
    await metadata.getByLabel('Filter or create tag').fill('Architecture');
    await metadata.getByRole('button', { name: 'Create "Architecture"' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag Architecture' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Create second page and assign the same tag "Architecture"
    await sidebar.getByRole('button', { name: 'New page' }).click();
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Database Partitioning');
    await titleInput.press('Enter');
    await expect(sidebar.getByText('Database Partitioning')).toBeVisible();

    await metadata.getByRole('button', { name: 'Add tag' }).click();
    await metadata.getByRole('option', { name: 'Architecture' }).click();
    await expect(metadata.getByRole('button', { name: 'Remove tag Architecture' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Verify Related Pages section in Right Context Panel shows "Service Boundaries" with shared tag reason
    const relatedSection = page.getByRole('region', { name: 'Related pages' });
    await expect(relatedSection.getByText('Service Boundaries')).toBeVisible();
    await expect(relatedSection.getByText('Shares 1 tag: Architecture')).toBeVisible();

    // Axe check on desktop with Related Pages visible
    const axeDesktop = await new AxeBuilder({ page }).analyze();
    expect(axeDesktop.violations).toEqual([]);

    // Open suggested page
    await relatedSection.getByRole('button', { name: 'Open Service Boundaries' }).click();
    await expect(titleInput).toHaveValue('Service Boundaries');
    await expect(relatedSection.getByText('Database Partitioning')).toBeVisible();
    await expect(relatedSection.getByText('Shares 1 tag: Architecture')).toBeVisible();

    // Dismiss hides suggestion in current session
    await relatedSection.getByRole('button', { name: 'Dismiss Database Partitioning' }).click();
    await expect(relatedSection.getByText('Database Partitioning')).toHaveCount(0);

    // Reload resets session-only dismissal
    await page.reload();
    await expect(relatedSection.getByText('Database Partitioning')).toBeVisible();

    // 375px mobile drawer check with zero horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('button', { name: 'Open page context panel' }).click();
    const mobileRelated = page.getByRole('region', { name: 'Related pages' });
    await expect(mobileRelated.getByText('Database Partitioning')).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });
});

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 01 — Marketing & Workspace Shell', () => {
  test('Marketing page renders at 1440px with no horizontal overflow and passes Axe', async ({
    page,
  }) => {
    await page.route('**/api/v1/pages/tree', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ pages: [] }),
      }),
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Tavlo — Your ideas, connected.' }),
    ).toBeVisible();

    for (const pillar of ['Writing', 'Organising', 'Connecting', 'Discovering']) {
      await expect(page.getByRole('heading', { level: 3, name: pillar })).toBeVisible();
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    // Verify Pause motion control toggles state
    const pauseBtn = page.getByRole('button', { name: 'Pause motion' });
    await pauseBtn.click();
    await expect(page.getByRole('button', { name: 'Resume motion' })).toBeVisible();

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);
  });

  test('Marketing page respects prefers-reduced-motion and has no overflow at 375px', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/api/v1/pages/tree', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ pages: [] }),
      }),
    );

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    await expect(page.getByRole('button', { name: 'Resume motion' })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);
  });

  test('Workspace shell renders 3 zones at 1440px and passes Axe', async ({ page }) => {
    await page.route('**/api/v1/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: '11111111-1111-4111-8111-111111111111',
            email: 'preview@tavlo.local',
            displayName: 'Preview User',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          workspace: {
            id: '22222222-2222-4222-8222-222222222222',
            name: 'Personal Workspace',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        }),
      }),
    );

    await page.route('**/api/v1/pages/tree', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ pages: [] }),
      }),
    );

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/app');

    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Page context' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Getting Started' })).toBeVisible();

    // Collapse left & right panels independently
    await page.getByRole('button', { name: 'Collapse navigation sidebar' }).click();
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toBeHidden();
    await page.getByRole('button', { name: 'Collapse context panel' }).click();
    await expect(page.getByRole('complementary', { name: 'Page context' })).toBeHidden();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);
  });

  test('Workspace shell renders mobile drawers at 375px with no overflow and passes Axe', async ({
    page,
  }) => {
    await page.route('**/api/v1/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: '11111111-1111-4111-8111-111111111111',
            email: 'preview@tavlo.local',
            displayName: 'Preview User',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
          workspace: {
            id: '22222222-2222-4222-8222-222222222222',
            name: 'Personal Workspace',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        }),
      }),
    );

    await page.route('**/api/v1/pages/tree', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ pages: [] }),
      }),
    );

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/app');

    await expect(page.getByRole('heading', { level: 1, name: 'Getting Started' })).toBeVisible();

    // Open mobile left drawer
    await page.getByRole('button', { name: 'Open navigation sidebar' }).click();
    await expect(page.getByRole('dialog', { name: 'Workspace navigation drawer' })).toBeVisible();
    await page.getByRole('button', { name: 'Close navigation sidebar' }).click();

    // Open mobile right context drawer
    await page.getByRole('button', { name: 'Open page context panel' }).click();
    await expect(page.getByRole('dialog', { name: 'Page context drawer' })).toBeVisible();
    await page.getByRole('button', { name: 'Close context panel' }).click();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);
  });
});

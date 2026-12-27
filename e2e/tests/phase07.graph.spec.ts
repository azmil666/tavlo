import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 07 — Local Knowledge Graph Explorer E2E', () => {
  test('unauthenticated user accessing /app/graph is redirected to /login', async ({ page }) => {
    await page.goto('/app/graph');
    await expect(page).toHaveURL(/\/login/);
  });

  test('expands from Context Panel to /app/graph, toggles depth, syncs Connections List, supports Set as center and back/forward', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p7-graph-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase07-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    const welcomePageId = page.url().split('/app/pages/')[1]!;

    // Create Hop-2 leaf page first, then Hop-1 hub page linking to Hop-2
    await page
      .getByRole('complementary', { name: 'Workspace navigation' })
      .getByRole('button', { name: 'New page' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Untitled');
    await page.getByLabel('Page title').fill('Graph Leaf Two');
    await page.locator('.ProseMirror').click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    await page
      .getByRole('complementary', { name: 'Workspace navigation' })
      .getByRole('button', { name: 'New page' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Untitled');
    await page.getByLabel('Page title').fill('Graph Hub One');
    const editor = page.locator('.ProseMirror');
    await editor.click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });
    await page.keyboard.type('Links to [[Graph Leaf');
    await page
      .getByRole('listbox', { name: 'Link to page' })
      .getByRole('option', { name: 'Graph Leaf Two' })
      .click();
    await expect(
      editor.locator('button[data-internal-link="true"]', { hasText: 'Graph Leaf Two' }),
    ).toBeVisible();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });
    const hubPageId = page.url().split('/app/pages/')[1]!;

    // Link Welcome to Tavlo -> Graph Hub One
    await page
      .getByRole('tree', { name: 'Workspace pages' })
      .getByRole('button', { name: 'Welcome to Tavlo', exact: true })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Welcome to Tavlo');
    await editor.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Explore [[Graph Hub');
    await page.getByRole('listbox', { name: 'Link to page' }).getByRole('option').first().click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    // Verify Context Panel Local Graph + Connections List & click Expand
    const graphSection = page
      .getByRole('complementary', { name: 'Page context' })
      .getByRole('region', { name: 'Local graph' });
    await expect(graphSection.getByTestId('local-graph-canvas')).toBeVisible();
    await expect(graphSection.getByText('Graph Hub One')).toBeVisible();

    await graphSection.getByRole('button', { name: 'Expand' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/graph\\?center=${welcomePageId}`));
    await expect(page.getByRole('heading', { name: 'Welcome to Tavlo' })).toBeVisible();

    // Toggle 2 hops -> Graph Leaf Two appears in Connections List
    // Reduce motion before toggling depth so transition-colors settles deterministically for Axe
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: '2 hops' }).click();
    await expect(page).toHaveURL(/depth=2/);
    await expect(
      page.getByLabel('Synchronized connections').getByText('Graph Leaf Two'),
    ).toBeVisible();

    // Axe accessibility check on /app/graph
    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);

    // Select Graph Hub One in Connections List and Set as center
    await page.getByRole('button', { name: /^Graph Hub One/ }).click();
    await page.getByRole('button', { name: 'Set as center' }).click();
    await expect(page).toHaveURL(new RegExp(`/app/graph\\?center=${hubPageId}`));
    await expect(page.getByRole('heading', { name: 'Graph Hub One' })).toBeVisible();

    // Browser Back restores Welcome to Tavlo as center
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/app/graph\\?center=${welcomePageId}`));
    await expect(page.getByRole('heading', { name: 'Welcome to Tavlo' })).toBeVisible();

    // Invalid center page handled gracefully
    await page.goto('/app/graph?center=00000000-0000-4000-8000-000000000000');
    await expect(page.getByText('Center page unavailable')).toBeVisible();
    await page.getByRole('button', { name: 'Open default page graph' }).click();
    await expect(page.getByRole('heading', { name: 'Welcome to Tavlo' })).toBeVisible();
  });

  test('/app/graph stacks cleanly at 375px mobile width without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const email = `p7-mobile-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase07-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    await page.goto('/app/graph');
    await expect(page.getByRole('heading', { name: 'Welcome to Tavlo' })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});

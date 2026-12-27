import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

interface ViewportSpec {
  name: 'mobile' | 'tablet' | 'desktop';
  width: number;
  height: number;
}

const VIEWPORTS: ViewportSpec[] = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

async function assertNoOverflowAndZeroSeriousAxe(page: Page, routeLabel: string) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    overflow.scrollWidth,
    `${routeLabel}: horizontal overflow (${overflow.scrollWidth} > ${overflow.clientWidth})`,
  ).toBeLessThanOrEqual(overflow.clientWidth);

  const axe = await new AxeBuilder({ page }).analyze();
  const seriousOrCritical = axe.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  expect(
    seriousOrCritical,
    `${routeLabel}: Axe serious/critical violations: ${JSON.stringify(seriousOrCritical, null, 2)}`,
  ).toEqual([]);
  expect(
    axe.violations,
    `${routeLabel}: Axe violations: ${JSON.stringify(axe.violations, null, 2)}`,
  ).toEqual([]);
}

test.describe('Phase 12 Milestone 2 — Accessibility & Responsive Audit', () => {
  test('public routes (/, /login, /register) pass Axe and have zero horizontal overflow at 375px, 768px, and 1440px', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of ['/', '/login', '/register']) {
        await page.goto(route);
        await expect(page.locator('main')).toBeVisible();
        await assertNoOverflowAndZeroSeriousAxe(page, `${route} @ ${vp.name} (${vp.width}px)`);
      }
    }

    // Keyboard-only validation check on /login
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await page.getByLabel('Email address').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Password')).toBeFocused();
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Please enter a valid email address')).toBeVisible();
    await expect(page.getByText('Password is required')).toBeVisible();
    await assertNoOverflowAndZeroSeriousAxe(page, '/login (validation errors) @ desktop');
  });

  test('authenticated routes pass Axe and have zero horizontal overflow across 375px, 768px, and 1440px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p12-a11y-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Display name').fill('A11y Auditor');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase12-a11y-pass');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });

    // Create a linked page, add a tag & collection, and trash one page so every route has real data
    await sidebar.getByRole('button', { name: 'New page' }).click();
    const titleInput = page.getByLabel('Page title');
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Accessibility Target Note');
    await titleInput.press('Enter');
    const editor = page.locator('.ProseMirror');
    await editor.click();
    await editor.fill('Target note body for graph and search.');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    const activePagePath = new URL(page.url()).pathname;

    // Add a tag inline
    await page.getByRole('button', { name: 'Add tag' }).click();
    await page.getByLabel('Filter or create tag').fill('audit-tag');
    await page.getByRole('button', { name: /Create "audit-tag"/ }).click();
    await expect(page.getByText('audit-tag')).toBeVisible();
    await sidebar.getByRole('button', { name: /Tags/ }).click();
    await expect(sidebar.getByRole('link', { name: 'audit-tag' })).toBeVisible();
    const tagHref = await sidebar.getByRole('link', { name: 'audit-tag' }).getAttribute('href');
    expect(tagHref).toMatch(/^\/app\/tags\/.+/);

    // Create a second page to trash
    await sidebar.getByRole('button', { name: 'New page' }).click();
    await expect(titleInput).toHaveValue('Untitled');
    await titleInput.fill('Trashed Audit Note');
    await titleInput.press('Enter');
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await sidebar.getByRole('button', { name: 'Actions for Trashed Audit Note' }).click();
    await page.getByRole('menuitem', { name: 'Move to Trash' }).click();

    // Create a collection on /app/collections
    await page.goto('/app/collections');
    await page.getByRole('button', { name: 'Create collection' }).click();
    await page.getByLabel('Collection name').fill('Audit Collection');
    await page.getByRole('dialog').getByRole('button', { name: 'Create collection' }).click();
    await expect(page.getByRole('link', { name: /Audit Collection/ })).toBeVisible();

    const routesToAudit = [
      activePagePath,
      '/app/graph',
      '/app/search?q=Target',
      '/app/collections',
      tagHref!,
      '/app/trash',
      '/app/settings',
    ];

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of routesToAudit) {
        await page.goto(route);
        await expect(page.locator('main')).toBeVisible();
        if (route.startsWith('/app/pages/')) {
          await expect(page.getByLabel('Page title')).toBeVisible();
        } else if (route === '/app/graph') {
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          await expect(page.getByRole('group', { name: 'Graph depth' })).toBeVisible();
        } else if (route.startsWith('/app/search')) {
          await expect(page.getByRole('heading', { level: 1, name: 'Search' })).toBeVisible();
          await expect(page.getByRole('link', { name: /Accessibility Target Note/ })).toBeVisible();
        } else if (route === '/app/collections') {
          await expect(page.getByRole('link', { name: /Audit Collection/ })).toBeVisible();
        } else if (route.startsWith('/app/tags/')) {
          await expect(page.getByRole('heading', { level: 1, name: /audit-tag/ })).toBeVisible();
        } else if (route === '/app/trash') {
          await expect(page.getByText('Trashed Audit Note')).toBeVisible();
        } else if (route === '/app/settings') {
          await expect(
            page.getByRole('heading', { level: 1, name: 'Account & Workspace' }),
          ).toBeVisible();
        }
        await assertNoOverflowAndZeroSeriousAxe(page, `${route} @ ${vp.name} (${vp.width}px)`);
      }
    }
  });

  test('supports keyboard-only navigation, drawer controls at 768px/375px, and focus restoration', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    const email = `p12-kbd-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase12-kbd-pass');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    for (const vp of [
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'mobile', width: 375, height: 812 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // Navigation drawer: open -> initial focus -> Shift+Tab/Tab wrap -> background inert -> Axe -> Escape -> focus restored
      const openNavBtn = page.getByRole('button', { name: 'Open navigation sidebar' });
      await expect(openNavBtn).toBeVisible();
      await openNavBtn.focus();
      await page.keyboard.press('Enter');

      const navDrawer = page.getByRole('dialog', { name: 'Workspace navigation drawer' });
      const navCloseBtn = navDrawer.getByRole('button', { name: 'Close navigation sidebar' });
      await expect(navDrawer).toBeVisible();
      await expect(navCloseBtn).toBeFocused();

      // Background is inert & opposite drawer cannot be opened
      await expect(page.locator('[inert]')).toHaveCount(1);
      await expect(page.getByRole('dialog', { name: 'Page context drawer' })).toHaveCount(0);

      // Shift+Tab from first focusable element wraps to last focusable ('Sign out')
      await page.keyboard.press('Shift+Tab');
      await expect(navDrawer.getByRole('button', { name: 'Sign out' })).toBeFocused();

      // Tab from last focusable wraps back to first focusable (Close button)
      await page.keyboard.press('Tab');
      await expect(navCloseBtn).toBeFocused();

      await assertNoOverflowAndZeroSeriousAxe(page, `nav drawer open @ ${vp.name} (${vp.width}px)`);

      await page.keyboard.press('Escape');
      await expect(navDrawer).toHaveCount(0);
      await expect(openNavBtn).toBeFocused();

      // Context drawer: open -> initial focus -> Shift+Tab/Tab wrap -> background inert -> Axe -> Escape -> focus restored
      const openContextBtn = page.getByRole('button', { name: 'Open page context panel' });
      await openContextBtn.focus();
      await page.keyboard.press('Enter');

      const contextDrawer = page.getByRole('dialog', { name: 'Page context drawer' });
      const contextCloseBtn = contextDrawer.getByRole('button', {
        name: 'Close page context panel',
      });
      await expect(contextDrawer).toBeVisible();
      await expect(contextCloseBtn).toBeFocused();
      await expect(page.locator('[inert]')).toHaveCount(1);
      await expect(navDrawer).toHaveCount(0);

      // Shift+Tab from first wraps to last focusable inside context drawer, then Tab wraps back to close button
      await page.keyboard.press('Shift+Tab');
      const focusInsideContext = await page.evaluate(() => {
        const dialog = document.querySelector('[aria-label="Page context drawer"]');
        return Boolean(dialog && document.activeElement && dialog.contains(document.activeElement));
      });
      expect(focusInsideContext).toBe(true);
      await expect(contextCloseBtn).not.toBeFocused();

      await page.keyboard.press('Tab');
      await expect(contextCloseBtn).toBeFocused();

      await assertNoOverflowAndZeroSeriousAxe(
        page,
        `context drawer open @ ${vp.name} (${vp.width}px)`,
      );

      await page.keyboard.press('Escape');
      await expect(contextDrawer).toHaveCount(0);
      await expect(openContextBtn).toBeFocused();
    }

    const openNavBtn = page.getByRole('button', { name: 'Open navigation sidebar' });
    await openNavBtn.focus();
    await page.keyboard.press('ControlOrMeta+k');
    const palette = page.getByRole('dialog', { name: 'Command Palette' });
    await expect(palette).toBeVisible();
    await expect(palette.getByRole('combobox', { name: 'Search workspace pages' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(palette).toHaveCount(0);
    await expect(openNavBtn).toBeFocused();
  });
});

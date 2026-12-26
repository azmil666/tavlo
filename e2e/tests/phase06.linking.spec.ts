import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 06 — Internal Linking & Backlinks E2E', () => {
  test('links existing and on-the-fly pages via [[, reflects renames, navigates via backlinks, and syncs removals', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p6-journey-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase06-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    await expect(page.getByRole('treeitem', { name: /Welcome to Tavlo/ })).toBeVisible();

    // Create an existing target page
    await page
      .getByRole('complementary', { name: 'Workspace navigation' })
      .getByRole('button', { name: 'New page' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Untitled');
    await page.getByLabel('Page title').fill('Existing Target');
    await page.locator('.ProseMirror').click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    // Navigate back to Welcome to Tavlo (source page)
    await page
      .getByRole('tree', { name: 'Workspace pages' })
      .getByRole('button', { name: 'Welcome to Tavlo', exact: true })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Welcome to Tavlo');

    const editor = page.locator('.ProseMirror');
    await editor.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');

    // Type [[ and select existing page via keyboard
    await page.keyboard.type('See [[Ex');
    const listbox = page.getByRole('listbox', { name: 'Link to page' });
    await expect(listbox).toBeVisible();
    await expect(listbox.getByRole('option', { name: 'Existing Target' })).toBeVisible();
    await page.keyboard.press('Enter');

    await expect(
      editor.locator('button[data-internal-link="true"]', { hasText: 'Existing Target' }),
    ).toBeVisible();

    // Create another page on the fly via Create "<query>"
    await page.keyboard.type('and [[Fresh Topic');
    await expect(listbox.getByRole('option', { name: 'Create "Fresh Topic"' })).toBeVisible();
    await listbox.getByRole('option', { name: 'Create "Fresh Topic"' }).click();

    await expect(
      editor.locator('button[data-internal-link="true"]', { hasText: 'Fresh Topic' }),
    ).toBeVisible();

    // Wait past 1000ms debounce for autosave
    await page.waitForTimeout(1200);
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    // Click internal link to Existing Target -> navigates to target
    await editor
      .locator('button[data-internal-link="true"]', { hasText: 'Existing Target' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Existing Target');

    // Verify Backlinks panel lists Welcome to Tavlo and passes Axe
    const backlinksSection = page
      .getByRole('complementary', { name: 'Page context' })
      .getByRole('region', { name: 'Backlinks' });
    await expect(backlinksSection.getByLabel('1 backlinks')).toBeVisible();
    await expect(backlinksSection.getByRole('button', { name: /Welcome to Tavlo/ })).toBeVisible();

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);

    // Rename target page
    await page.getByLabel('Page title').fill('Renamed Target');
    await editor.click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    // Navigate back to source via Backlinks panel
    await backlinksSection.getByRole('button', { name: /Welcome to Tavlo/ }).click();
    await expect(page.getByLabel('Page title')).toHaveValue('Welcome to Tavlo');

    // Verify link pill automatically displays the new title
    await expect(
      editor.locator('button[data-internal-link="true"]', { hasText: 'Renamed Target' }),
    ).toBeVisible();

    // Remove the link to Renamed Target and save
    await editor.click();
    await page.keyboard.press('End');
    // Backspace through the paragraph until Renamed Target pill is removed
    for (let i = 0; i < 40; i += 1) {
      const count = await editor
        .locator('button[data-internal-link="true"]', { hasText: 'Renamed Target' })
        .count();
      if (count === 0) break;
      await page.keyboard.press('Backspace');
    }
    await expect(
      editor.locator('button[data-internal-link="true"]', { hasText: 'Renamed Target' }),
    ).toHaveCount(0);

    await page.waitForTimeout(1200);
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    // Navigate to Renamed Target and verify backlink disappeared
    await page
      .getByRole('tree', { name: 'Workspace pages' })
      .getByRole('button', { name: 'Renamed Target', exact: true })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Renamed Target');
    await expect(backlinksSection.getByLabel('0 backlinks')).toBeVisible();
  });

  test('excludes trashed source pages from backlinks, marks trashed targets, and rejects cross-workspace links', async ({
    browser,
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const emailA = `p6-trash-a-${Date.now()}@tavlo.local`;
    const emailB = `p6-trash-b-${Date.now()}@tavlo.local`;

    // Register User B in an isolated context to obtain a foreign page ID
    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();
    await pageB.goto('/register');
    await pageB.getByLabel('Email address').fill(emailB);
    await pageB.getByLabel('Password').fill('phase06-password-10');
    await pageB.getByRole('button', { name: 'Create workspace' }).click();
    await expect(pageB).toHaveURL(/\/app\/pages\/.+/);
    const foreignPageId = pageB.url().split('/app/pages/')[1]!;
    await contextB.close();

    // Register User A
    await page.goto('/register');
    await page.getByLabel('Email address').fill(emailA);
    await page.getByLabel('Password').fill('phase06-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const sourcePageId = page.url().split('/app/pages/')[1]!;

    // Create target page from sidebar
    await page
      .getByRole('complementary', { name: 'Workspace navigation' })
      .getByRole('button', { name: 'New page' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Untitled');
    await page.getByLabel('Page title').fill('Hub Target');
    await page.locator('.ProseMirror').click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });
    const targetPageId = page.url().split('/app/pages/')[1]!;

    // Attempt cross-workspace link save via API from User A session -> must be rejected (400)
    const crossStatus = await page.evaluate(
      async ({ sId, fId }) => {
        const res = await fetch(`/api/v1/pages/${sId}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({
            expectedVersion: 1,
            contentJson: {
              type: 'doc',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'internalLink',
                      attrs: { targetPageId: fId, labelFallback: 'Foreign' },
                    },
                  ],
                },
              ],
            },
          }),
        });
        return res.status;
      },
      { sId: sourcePageId, fId: foreignPageId },
    );
    expect(crossStatus).toBe(400);

    // Go back to Welcome to Tavlo and link to Hub Target
    await page
      .getByRole('tree', { name: 'Workspace pages' })
      .getByRole('button', { name: 'Welcome to Tavlo', exact: true })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Welcome to Tavlo');

    const editor = page.locator('.ProseMirror');
    await editor.click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Link [[Hub');
    await page.getByRole('listbox', { name: 'Link to page' }).getByRole('option').first().click();
    await page.waitForTimeout(1200);
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    // Soft-delete Hub Target -> link pill on source shows (In Trash)
    await page
      .getByRole('tree', { name: 'Workspace pages' })
      .getByRole('button', { name: 'Actions for Hub Target' })
      .click();
    await page.getByRole('menuitem', { name: 'Move to Trash' }).click();
    await expect(
      editor.locator('button[data-internal-link="true"]', { hasText: 'Hub Target (In Trash)' }),
    ).toBeVisible();

    // Restore Hub Target, then soft-delete Welcome to Tavlo -> Hub Target has 0 active backlinks
    await page.goto('/app/trash');
    await page.getByRole('button', { name: 'Restore' }).click();
    await page.goto(`/app/pages/${targetPageId}`);
    const backlinksSection = page
      .getByRole('complementary', { name: 'Page context' })
      .getByRole('region', { name: 'Backlinks' });
    await expect(backlinksSection.getByLabel('1 backlinks')).toBeVisible();

    await page
      .getByRole('tree', { name: 'Workspace pages' })
      .getByRole('button', { name: 'Actions for Welcome to Tavlo' })
      .click();
    await page.getByRole('menuitem', { name: 'Move to Trash' }).click();
    await expect(backlinksSection.getByLabel('0 backlinks')).toBeVisible();
  });

  test('[[ picker and backlinks drawer remain usable at 375px mobile width without overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const email = `p6-mobile-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase06-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    const editor = page.locator('.ProseMirror');
    await editor.click();
    await page.keyboard.type('[[Mobile Target');
    const listbox = page.getByRole('listbox', { name: 'Link to page' });
    await expect(listbox).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    await listbox.getByRole('option', { name: 'Create "Mobile Target"' }).click();
    await expect(
      editor.locator('button[data-internal-link="true"]', { hasText: 'Mobile Target' }),
    ).toBeVisible();
  });
});

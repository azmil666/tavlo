import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 05 — Rich-Text Editor & Reliable Autosave E2E', () => {
  test('writes formatted blocks, autosaves, persists across reload, and verifies contentText', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p5-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase05-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    await expect(page.getByRole('treeitem', { name: /Welcome to Tavlo/ })).toBeVisible();

    // Create a fresh page
    await page
      .getByRole('complementary', { name: 'Workspace navigation' })
      .getByRole('button', { name: 'New page' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Untitled');

    // Update page title and let the title save settle
    await page.getByLabel('Page title').fill('Editorial Systems');

    const editor = page.locator('.ProseMirror');
    await editor.click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    // 2. Write a heading
    await page.getByRole('button', { name: /Heading 1/ }).click();
    await page.keyboard.type('Core Principles');
    await expect(editor.locator('h1')).toHaveText('Core Principles');
    await page.keyboard.press('Enter');

    // 3-4. Add paragraphs with bold and italic
    await page.keyboard.type('Write with ');
    await page.getByRole('button', { name: /Bold/ }).click();
    await page.keyboard.type('clarity');
    await page.getByRole('button', { name: /Bold/ }).click();
    await page.keyboard.type(' and ');
    await page.getByRole('button', { name: /Italic/ }).click();
    await page.keyboard.type('restraint');
    await page.getByRole('button', { name: /Italic/ }).click();
    await page.keyboard.press('Enter');

    // 5. Bullet list
    await page.getByRole('button', { name: /Bullet list/ }).click();
    await page.keyboard.type('Bullet one');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter'); // exit bullet list

    // 5b. Ordered list
    await page.getByRole('button', { name: /Ordered list/ }).click();
    await page.keyboard.type('Ordered one');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter'); // exit ordered list

    // 6. Code block
    await page.getByRole('button', { name: /Code block/ }).click();
    await page.keyboard.type('const tavlo = true;');

    // 7. Wait past 1000ms debounce and confirm Saved indicator
    await page.waitForTimeout(1200);
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(axeResults.violations).toEqual([]);

    const currentUrl = page.url();
    const pageId = currentUrl.split('/app/pages/')[1]!;

    // 8. Reload browser
    await page.reload();

    // 9. Verify all formatted content is restored
    await expect(page.getByLabel('Page title')).toHaveValue('Editorial Systems');
    await expect(editor.locator('h1')).toHaveText('Core Principles');
    await expect(editor.locator('strong')).toHaveText('clarity');
    await expect(editor.locator('em')).toHaveText('restraint');
    await expect(editor.locator('ul li')).toContainText('Bullet one');
    await expect(editor.locator('ol li')).toContainText('Ordered one');
    await expect(editor.locator('pre code')).toHaveText('const tavlo = true;');

    // 10. Verify plain-text contentText persisted on server
    const apiData = await page.evaluate(async (id) => {
      const res = await fetch(`/api/v1/pages/${id}`, { credentials: 'include' });
      return (await res.json()) as { page: { contentText: string } };
    }, pageId);
    expect(apiData.page.contentText).toContain('Core Principles');
    expect(apiData.page.contentText).toContain('Write with clarity and restraint');
    expect(apiData.page.contentText).toContain('const tavlo = true;');
  });

  test('handles in-flight edits, failed save retry, and 409 conflict without losing local buffer', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const email = `p5-recovery-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase05-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);
    await expect(page.getByRole('treeitem', { name: /Welcome to Tavlo/ })).toBeVisible();

    await page
      .getByRole('complementary', { name: 'Workspace navigation' })
      .getByRole('button', { name: 'New page' })
      .click();
    await expect(page.getByLabel('Page title')).toHaveValue('Untitled');
    const editor = page.locator('.ProseMirror');
    await expect(editor).toBeVisible();
    await editor.click();

    // 11. Edit while a save is in-flight
    let releaseFirstSave!: () => void;
    const firstSaveGate = new Promise<void>((resolve) => {
      releaseFirstSave = resolve;
    });
    let patchCount = 0;

    await page.route('**/api/v1/pages/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        patchCount += 1;
        if (patchCount === 1) {
          await firstSaveGate;
        }
      }
      await route.continue();
    });

    await page.keyboard.type('First draft ');
    await page.keyboard.press('Control+s');
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saving…');

    // Type additional text while first save is in-flight
    await page.keyboard.type('plus in-flight edit');
    releaseFirstSave();

    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 6000,
    });
    expect(patchCount).toBe(2);
    await expect(editor).toContainText('First draft plus in-flight edit');

    await page.unroute('**/api/v1/pages/*');

    // 12. Failed save and Retry
    let failNext = true;
    await page.route('**/api/v1/pages/*', async (route) => {
      if (route.request().method() === 'PATCH' && failNext) {
        failNext = false;
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Server busy' } }),
        });
        return;
      }
      await route.continue();
    });

    await page.keyboard.type(' — retry text');
    await expect(page.getByText('Save failed — Retry')).toBeVisible({ timeout: 5000 });
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved', {
      timeout: 5000,
    });
    await expect(editor).toContainText('retry text');

    await page.unroute('**/api/v1/pages/*');

    // 13. Stale-version 409 CONFLICT preserves local editor buffer
    await page.route('**/api/v1/pages/*', async (route) => {
      if (route.request().method() === 'PATCH') {
        await route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { code: 'CONFLICT', message: 'Page has been modified by another session' },
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.keyboard.type(' — conflict buffer');
    await expect(page.getByText('Version conflict detected')).toBeVisible({ timeout: 5000 });
    await expect(editor).toContainText('conflict buffer');

    // Confirm reload dialog opens and reloads clean server version when confirmed
    await page.getByRole('button', { name: 'Reload server version' }).click();
    const conflictDialog = page.getByRole('dialog', { name: 'Reload server version?' });
    await expect(conflictDialog).toBeVisible();
    await conflictDialog.getByRole('button', { name: 'Discard local & reload' }).click();
    await expect(conflictDialog).toBeHidden();
    await expect(page.getByRole('banner').getByRole('status')).toHaveText('Saved');
    await expect(editor).not.toContainText('conflict buffer');
  });

  test('editor and toolbar remain usable at 375px mobile width without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const email = `p5-mobile-${Date.now()}@tavlo.local`;

    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password').fill('phase05-password-10');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page).toHaveURL(/\/app\/pages\/.+/);

    await expect(page.getByRole('toolbar', { name: 'Formatting options' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});

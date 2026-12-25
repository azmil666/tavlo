import { expect, test } from '@playwright/test';

test.describe('Phase 03 — Authentication, Workspace & Settings E2E', () => {
  test('unauthenticated user accessing /app is redirected to /login', async ({ page }) => {
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp/);
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in to Tavlo' })).toBeVisible();
  });

  test('full auth lifecycle: register -> persist on reload -> update workspace & password -> logout -> session revoked -> login', async ({
    page,
  }) => {
    const uniqueEmail = `e2e-${Date.now()}@tavlo.local`;
    const initialPassword = 'initial-password-10';
    const updatedPassword = 'updated-password-20';

    // 1. Register a new account
    await page.goto('/register');
    await page.getByLabel('Display name').fill('E2E Researcher');
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.getByLabel('Password').fill(initialPassword);
    await page.getByRole('button', { name: 'Create workspace' }).click();

    // 2. Confirm landing in /app and personal workspace exists
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toContainText(
      'Personal Workspace',
    );
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toContainText(
      'E2E Researcher',
    );

    // 3. Reload and confirm session persists
    await page.reload();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toContainText(
      'Personal Workspace',
    );

    // 9a. Authenticated user visiting /login or /register redirects to /app
    await page.goto('/login');
    await expect(page).toHaveURL(/\/app$/);
    await page.goto('/register');
    await expect(page).toHaveURL(/\/app$/);

    // 4. Navigate to /app/settings and update workspace name
    await page.goto('/app/settings');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Account & Workspace' }),
    ).toBeVisible();

    await page.getByLabel('Workspace name').fill('Editorial Archive');
    await page.getByRole('button', { name: 'Save workspace name' }).click();
    await expect(page.getByText('Workspace name updated.')).toBeVisible();

    // 5. Change password
    await page.getByLabel('Current password').fill(initialPassword);
    await page.getByLabel('New password', { exact: true }).fill(updatedPassword);
    await page.getByLabel('Confirm new password').fill(updatedPassword);
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.getByText('Password updated and other sessions revoked.')).toBeVisible();

    // Confirm updated workspace name reflects in /app
    await page.getByRole('link', { name: '← Back to workspace' }).click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('complementary', { name: 'Workspace navigation' })).toContainText(
      'Editorial Archive',
    );

    // 6. Logout
    await page.getByRole('button', { name: 'Sign out' }).click();

    // 8. Confirm redirected to /login
    await expect(page).toHaveURL(/\/login/);

    // 7. Confirm session is revoked on server & /app redirects back to /login
    const meStatus = await page.evaluate(async () => {
      const res = await fetch('/api/v1/auth/me', { credentials: 'include' });
      return res.status;
    });
    expect(meStatus).toBe(401);

    await page.goto('/app');
    await expect(page).toHaveURL(/\/login/);

    // Verify new password works on login
    await page.getByLabel('Email address').fill(uniqueEmail);
    await page.getByLabel('Password').fill(updatedPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/app$/);
  });
});

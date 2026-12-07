import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('authentication and role routing', () => {
  test('admin lands on the admin portal', async ({ page }) => {
    await login(page, 'ADM555SUPV', 'password789', '/admin');
    await expect(page.getByText(/admin portal/i).first()).toBeVisible();
  });

  test('student lands on the student dashboard', async ({ page }) => {
    await login(page, '903111222', 'password123', '/student');
    await expect(page.getByText('Requirements Checklist', { exact: true })).toBeVisible();
    await expect(page.getByText('Alex Burdell').first()).toBeVisible();
  });

  test('organization lands on its own workspace', async ({ page }) => {
    await login(page, 'ORG-PADC', 'padc123', '/org');
    await expect(page.getByText(/workspace/i).first()).toBeVisible();
    await expect(page.getByText(/recognized student organization/i).first()).toBeVisible();
  });
});

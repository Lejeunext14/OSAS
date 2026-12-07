import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('student real flows', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, '903111222', 'password123', '/student');
  });

  test('dashboard shows official information and requirements', async ({ page }) => {
    await expect(page.getByText('Official Information', { exact: true })).toBeVisible();
    await expect(page.getByText('Requirements Checklist', { exact: true })).toBeVisible();
    await expect(page.getByText('BSIT', { exact: true }).first()).toBeVisible();
  });

  test('student calendar loads', async ({ page }) => {
    await page.goto('/student/calendar');
    await expect(page.getByText('Campus Calendar', { exact: true })).toBeVisible({ timeout: 30_000 });
  });
});

test.describe('organization real flows', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'ORG-PADC', 'padc123', '/org');
  });

  test('workspace shows organization-scoped clearance', async ({ page }) => {
    await expect(page.getByText(/workspace/i).first()).toBeVisible();
    await expect(page.getByText(/recognized student organization/i).first()).toBeVisible();
  });

  test('organization requirements page loads', async ({ page }) => {
    await page.goto('/org/requirements');
    await expect(page.getByText('Requirements', { exact: true }).first()).toBeVisible({ timeout: 30_000 });
  });

  test('organization report page loads', async ({ page }) => {
    await page.goto('/org/report');
    await expect(page.locator('body')).toContainText(/report/i, { timeout: 30_000 });
  });
});

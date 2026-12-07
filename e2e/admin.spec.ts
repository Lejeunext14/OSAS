import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('admin real flows', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'ADM555SUPV', 'password789', '/admin');
  });

  test('student directory loads and searches a seeded student', async ({ page }) => {
    await page.goto('/admin/students');
    await expect(page.getByText('Student Directory', { exact: true })).toBeVisible();
    await page.getByPlaceholder('Search by name or student number...').fill('Alex Burdell');
    await expect(page.getByText('Alex Burdell').first()).toBeVisible({ timeout: 30_000 });
  });

  test('student detail shows the clearance checklist', async ({ page }) => {
    await page.goto('/admin/students/903111222');
    await expect(page.getByText('Requirements Checklist', { exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Office Holds', { exact: true }).first()).toBeVisible({ timeout: 30_000 });
  });

  test('office holds workspace exposes all office units', async ({ page }) => {
    await page.goto('/admin/offices');
    await expect(page.getByText('Cross-Office Accountability')).toBeVisible();
    for (const code of ['CLINIC', 'ADMISSION', 'GUIDANCE', 'MARKETING', 'NSRP']) {
      await expect(page.getByText(code, { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    }
  });

  test('office hold modal opens with student search', async ({ page }) => {
    await page.goto('/admin/offices');
    await expect(page.getByText('CLINIC', { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: /place hold/i }).first().click();
    await expect(page.getByText('Place Office Hold', { exact: true })).toBeVisible();
    await expect(page.getByPlaceholder('Search by student ID or name...')).toBeVisible();
  });

  test('reports archive loads', async ({ page }) => {
    await page.goto('/admin/report');
    await expect(page.getByRole('heading', { name: 'Organization Archive' })).toBeVisible({ timeout: 30_000 });
  });

  test('requirement definitions load', async ({ page }) => {
    await page.goto('/admin/requirements');
    await expect(page.getByText('Requirement Definitions', { exact: true })).toBeVisible({ timeout: 30_000 });
  });

  test('campus calendar loads', async ({ page }) => {
    await page.goto('/admin/calendar');
    await expect(page.getByText('Campus Calendar', { exact: true })).toBeVisible({ timeout: 30_000 });
  });
});

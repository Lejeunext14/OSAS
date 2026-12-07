import { expect, type Page } from '@playwright/test';

/**
 * Log in through the real form. A fixed device id keeps serial tests from
 * tripping the single-active-device guard while still exercising real auth.
 */
export async function login(page: Page, loginId: string, password: string, targetPath: string) {
  await page.addInitScript(() => {
    localStorage.setItem('osas_device_id', 'e2e-suite-device');
  });
  await page.goto('/login');
  await page.locator('#student-id').fill(loginId);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(
    (url) => url.pathname === targetPath || url.pathname.startsWith(`${targetPath}/`),
    { timeout: 30_000 }
  );
}

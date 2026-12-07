import { test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Captures the screens used in Chapter IV (Results and Discussion).
 *
 *  - "fig-NN-…" files replace the figure with the same number in the paper.
 *  - "new-…" files are pages or windows that exist in the system but have no
 *    figure yet (Student portal, Office portal, Office Holds, Masterlist, …).
 *
 * Every shot runs in its own step and a failure is only logged, so one missing
 * button does not stop the rest. Results: screenshots/chapter4/ plus
 * screenshots/chapter4/_report.md listing what was captured or skipped.
 *
 * Accounts (defaults are the seeded demo accounts from prisma/seed.ts):
 *   SCREENS_ADMIN_ID / SCREENS_ADMIN_PASSWORD       (ADM555SUPV / password789)
 *   SCREENS_ORG_ID / SCREENS_ORG_PASSWORD           (ORG-PADC / padc123)
 *   SCREENS_STUDENT_ID / SCREENS_STUDENT_PASSWORD   (903111222 / password123)
 *   SCREENS_OFFICE_ID / SCREENS_OFFICE_PASSWORD     (no default — the seed has
 *     no office account; create one in Admin → Offices, then set these)
 */

const OUT_DIR = path.resolve('screenshots/chapter4');
const env = (k: string, d = '') => process.env[k] || d;

const ACCOUNTS = {
  admin: { id: env('SCREENS_ADMIN_ID', 'ADM555SUPV'), pw: env('SCREENS_ADMIN_PASSWORD', 'password789'), home: '/admin' },
  org: { id: env('SCREENS_ORG_ID', 'ORG-PADC'), pw: env('SCREENS_ORG_PASSWORD', 'padc123'), home: '/org' },
  student: { id: env('SCREENS_STUDENT_ID', '903111222'), pw: env('SCREENS_STUDENT_PASSWORD', 'password123'), home: '/student' },
  office: { id: env('SCREENS_OFFICE_ID'), pw: env('SCREENS_OFFICE_PASSWORD'), home: '/office' },
};
// Student opened from the admin and organization portals.
const SAMPLE_STUDENT = env('SCREENS_SAMPLE_STUDENT', ACCOUNTS.student.id);

type Result = { file: string; status: 'captured' | 'failed' | 'skipped'; note?: string };
const results: Result[] = [];

fs.mkdirSync(OUT_DIR, { recursive: true });

async function settle(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {});
  // Wait for loading spinners/skeletons to disappear, then let charts animate.
  await page
    .locator('.animate-spin, .animate-pulse')
    .first()
    .waitFor({ state: 'hidden', timeout: 15_000 })
    .catch(() => {});
  await page.waitForTimeout(1200);
}

async function login(page: Page, who: keyof typeof ACCOUNTS) {
  const acc = ACCOUNTS[who];
  await page.addInitScript(() => {
    localStorage.setItem('osas_device_id', 'chapter4-screens-device');
    localStorage.setItem('omsc-theme', 'light');
  });
  await page.goto('/login');
  await page.locator('#student-id').fill(acc.id);
  await page.locator('#password').fill(acc.pw);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL((u) => u.pathname.startsWith(acc.home), { timeout: 45_000 });
  await settle(page);
}

async function shot(page: Page, file: string, fn: () => Promise<void>) {
  try {
    await fn();
    await settle(page);
    await page.screenshot({ path: path.join(OUT_DIR, `${file}.png`) });
    results.push({ file, status: 'captured' });
  } catch (err) {
    results.push({ file, status: 'failed', note: String(err).split('\n')[0].slice(0, 200) });
  } finally {
    // Close any dialog left open so the next shot starts clean.
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(300);
  }
}

const open = (page: Page, url: string) => async () => {
  await page.goto(url);
};
const click = (page: Page, url: string | null, name: RegExp) => async () => {
  if (url) {
    await page.goto(url);
    await settle(page);
  }
  await page.getByRole('button', { name }).first().click({ timeout: 15_000 });
  await page.waitForTimeout(600);
};
const tab = (page: Page, url: string, name: RegExp) => async () => {
  await page.goto(url);
  await settle(page);
  const t = page.getByRole('tab', { name }).or(page.getByRole('button', { name })).first();
  await t.click({ timeout: 15_000 });
};

test.describe.configure({ mode: 'serial' });

test('login page and its dialogs', async ({ page }) => {
  await shot(page, 'fig-09-login', open(page, '/login'));
  await shot(page, 'new-login-forgot-password', click(page, '/login', /forgot password/i));
  await shot(page, 'new-login-create-account', click(page, '/login', /register as student|create account/i));
});

test('admin portal', async ({ page }) => {
  await login(page, 'admin');
  await shot(page, 'fig-10-admin-dashboard', open(page, '/admin'));
  await shot(page, 'fig-11-admin-student-directory', open(page, '/admin/students'));
  await shot(page, 'fig-12-admin-organization-directory', open(page, '/admin/organizations'));
  await shot(page, 'fig-13-admin-report-organization-archive', open(page, '/admin/report'));
  await shot(page, 'new-admin-report-masterlist', tab(page, '/admin/report', /masterlist/i));
  await shot(page, 'new-admin-report-user-activity-logs', tab(page, '/admin/report', /user activity logs/i));
  await shot(page, 'fig-14-admin-data-integration', open(page, '/admin/data-integration'));
  await shot(page, 'fig-15-admin-database-backup', open(page, '/admin/database-backup'));
  await shot(page, 'fig-16-admin-calendar', open(page, '/admin/calendar'));
  await shot(page, 'fig-17-admin-analytics', open(page, '/admin/analytics'));
  await shot(page, 'fig-18-admin-requirements', open(page, '/admin/requirements'));
  await shot(page, 'fig-19-admin-settings', open(page, '/admin/settings'));
  await shot(page, 'fig-20-admin-add-student-step1', click(page, '/admin/students', /add (new )?student/i));
  await shot(page, 'fig-23-admin-student-handbook', click(page, '/admin', /handbook/i));
  await shot(page, 'fig-24-admin-student-profile', open(page, `/admin/students/${SAMPLE_STUDENT}`));
  await shot(page, 'fig-25-admin-good-moral-evaluation', click(page, `/admin/students/${SAMPLE_STUDENT}`, /evaluation/i));
  await shot(page, 'fig-26-admin-student-profile-editing', click(page, `/admin/students/${SAMPLE_STUDENT}`, /update records/i));
  await shot(page, 'new-admin-semester-id-validation', click(page, `/admin/students/${SAMPLE_STUDENT}`, /(validate|verify) id/i));
  await shot(page, 'fig-27-admin-register-organization', click(page, '/admin/organizations', /add organization|register/i));
  await shot(page, 'new-admin-office-holds', open(page, '/admin/offices'));
  await shot(page, 'new-admin-place-office-hold', click(page, '/admin/offices', /place hold/i));
  await shot(page, 'new-admin-notifications', open(page, '/notifications'));
});

test('organization portal', async ({ page }) => {
  await login(page, 'org');
  await shot(page, 'fig-30-org-dashboard', open(page, '/org'));
  await shot(page, 'fig-31-org-students', open(page, '/org/students'));
  await shot(page, 'fig-32-org-add-member', click(page, '/org/students', /add member/i));
  await shot(page, 'new-org-member-detail', open(page, `/org/students/${SAMPLE_STUDENT}`));
  await shot(page, 'new-org-log-violation', click(page, `/org/students/${SAMPLE_STUDENT}`, /log violation/i));
  await shot(page, 'fig-33-org-requirements', open(page, '/org/requirements'));
  await shot(page, 'fig-34-org-new-requirement', click(page, '/org/requirements', /(add|new) (new )?requirement/i));
  await shot(page, 'fig-35-org-uploads', open(page, '/org/uploads'));
  await shot(page, 'fig-37-org-upload-document', click(page, '/org/uploads', /upload document/i));
  await shot(page, 'fig-36-org-reports', open(page, '/org/report'));
  await shot(page, 'fig-38-org-calendar', open(page, '/org/calendar'));
  await shot(page, 'fig-39-org-schedule-event', click(page, '/org/calendar', /add event/i));
  await shot(page, 'fig-40-org-settings', open(page, '/settings'));
  await shot(page, 'fig-41-org-profile', open(page, '/profile'));
});

test('student portal (no figures yet)', async ({ page }) => {
  await login(page, 'student');
  await shot(page, 'new-student-dashboard', open(page, '/student'));
  await shot(page, 'new-student-submit-proof', click(page, '/student', /submit proof/i));
  await shot(page, 'new-student-calendar', open(page, '/student/calendar'));
  await shot(page, 'new-student-profile', open(page, '/profile'));
  await shot(page, 'new-student-settings', open(page, '/settings'));
  await shot(page, 'new-student-notifications', open(page, '/notifications'));
});

test('office portal (no figures yet)', async ({ page }) => {
  if (!ACCOUNTS.office.id || !ACCOUNTS.office.pw) {
    results.push({ file: 'new-office-dashboard', status: 'skipped', note: 'Set SCREENS_OFFICE_ID and SCREENS_OFFICE_PASSWORD' });
    return;
  }
  await login(page, 'office');
  await shot(page, 'new-office-dashboard', open(page, '/office'));
});

test.afterAll(() => {
  const lines = [
    '# Chapter IV screenshot run',
    '',
    `Base URL: ${process.env.SCREENS_BASE_URL || 'http://127.0.0.1:5173 (local)'}`,
    `Run at: ${new Date().toISOString()}`,
    '',
    '| File | Status | Note |',
    '|---|---|---|',
    ...results.map((r) => `| ${r.file}.png | ${r.status} | ${r.note ?? ''} |`),
  ];
  fs.writeFileSync(path.join(OUT_DIR, '_report.md'), lines.join('\n') + '\n');
});

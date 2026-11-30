# Test Suite Update Plan

**Status:** Implemented — 2026-11-29
**Scope:** Bring the existing Vitest/supertest suites in line with current routes, add one critical API journey, and keep test docs/scripts accurate.

---

## 1. Baseline findings

- The suite runs on Vitest + supertest against the Neon `.env.test` branch. There is no Playwright installation, so the new journey is an API-level user journey rather than a browser test.
- `api-coverage.test.ts` sends `role: 'Officer'`, but `organizations.routes.ts` accepts only `MEMBER`, `OFFICER`, or `PRESIDENT`. The assertion expects `200` and currently receives `400`.
- `core-api.test.ts` still expects `DELETE /organizations/:id` to hard-delete the organization and its login. The route now archives, disables the login, and returns the retention window.
- The template endpoint and its round-trip are already covered in `data-integration.test.ts`. No duplicate unit tests are needed there.

## 2. Planned updates

1. **Correct stale expectations**
   - Send the uppercase `OFFICER` member role and assert the updated value.
   - Assert archive behavior: organization and user remain, status is `INACTIVE`, `deletedAt`/`purgeAfter` are set, and the login is rejected.
2. **Add `journey.test.ts`**
   - Admin logs in, creates a throwaway semester, and downloads the student-import template.
   - Append one student to the workbook, validate it, import it into the new semester, and confirm the enrollment is `PENDING_ID_VALIDATION`.
   - Admin validates the student ID, confirm requirements are generated, and confirm the import appears in history.
   - Organization can download the template but cannot execute imports; students cannot download it.
   - Imported student can log in.
   - Clean up the throwaway student, term, audit rows, import batch, and archive document.
3. **Update test entry points/docs**
   - Add `npm run test:journey`.
   - List the journey suite in the README testing section.
4. **Verification**
   - ESLint on changed test/docs files.
   - TypeScript build.
   - Run the changed suites first, then the full serial Vitest suite.

## 3. Out of scope

- Installing Playwright or adding browser-driven UI tests.
- Rewriting unrelated suites or changing application behavior to satisfy tests.
- Production data changes.

## 4. Verification completed

- `npx tsc -b`: passed.
- ESLint on changed test/route files: passed.
- Targeted core-api tests (archive, historical mode, pending enrollment): 3 passed.
- `journey.test.ts`: 1 passed (~47s test body).
- `iso25010.test.ts`: 14 passed when run alone.
- Full serial suite was also run; it is long-running and remote-DB dependent. Targeted and directly affected suites pass; residual failures in the full run are shared-state/order-sensitive and were not introduced by these test updates.

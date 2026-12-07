# Testing Results for Chapter IV — How to Capture

`scripts\thesis-tests.bat` runs the real automated tests in **Command Prompt**, one figure at a time.
Before each figure it clears the window and prints the figure title. It then runs the tests and
pauses so you can take a clean screenshot (Win+Shift+S). Press any key for the next figure.

## 1. One-time setup

**Quick way:** from the OSAS folder run `scripts\setup-thesis-tests.bat`. It installs PostgreSQL 16 (password `postgres`)
if needed, creates `omsc_test`, writes `.env.test`, installs k6, and runs `npm install`. Approve the Windows prompts.
The manual steps below do the same thing.


1. **Test database.** The tests wipe and reseed their database, so **never point them at production**.
   Choose one:
   - **Local PostgreSQL** (install from postgresql.org, user `postgres`, password `postgres`), then create
     an empty database named `omsc_test` in pgAdmin.
   - **Neon test branch.** Use the `test` branch connection strings from the Neon console.
2. Create `.env.test` in the OSAS folder (copy `.env.example.test`). For local PostgreSQL:
   ```
   NEON_BRANCH=local
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/omsc_test?sslmode=disable"
   DATABASE_URL_UNPOOLED="postgresql://postgres:postgres@localhost:5432/omsc_test?sslmode=disable"
   JWT_SECRET=test_only_jwt_secret_key
   PORT=5100
   ```
3. Install k6 for the last figure: `winget install k6 --source winget`
4. `npm install` (once)

## 2. Run

```
cd C:\Users\lejeu\OSAS
scripts\thesis-tests.bat
```

To restart from a given step, for example step 7: `scripts\thesis-tests.bat 7`

Maximise the Command Prompt window before you start so long results fit on one screen.

## 3. Figures captured (in order)

| Step | Figure title (for the paper) | Test files |
|---|---|---|
| 1 | Unit testing of the login, authentication, and security module. | security, password-hashing |
| 2 | Unit testing of the data integration module (Excel, CSV, and Google Sheets import). | data-integration, settings-import |
| 3 | Unit testing of the rule-based validation engine and Good Moral eligibility rules. | unit, good-moral-rules, clearance-violation-blocking |
| 4 | Unit testing of requirement scope and organization requirement assignment. | requirement-scope, p0-org-scoping |
| 5 | Unit testing of the office hold module. | office-holds |
| 6 | Unit testing of semester enrollment and academic term scheduling. | enrollment, term-scheduler |
| 7 | Unit testing of document upload, verification, and download. | documents |
| 8 | Unit testing of report generation and analytics. | analytics-briefing, report-ledgers-delete |
| 9 | Integration testing of the OSAS API and end-to-end clearance workflow. | unit-and-integration, journey, functionality |
| 10 | Testing of OSAS based on the ISO/IEC 25010 quality characteristics. | iso25010 |
| 11 | Concurrent load testing of the OSAS API with 50 simultaneous requests. | load |
| 12 | Summary of the complete automated test suite of OSAS. | `npm test` (all files) |
| 13 | Load testing of OSAS using Grafana k6. | `k6-load.js` against the API on the test database |

If a step fails, screenshot it anyway and keep going. The paper should report what actually
happened, and the failure shows what to fix.

## 4. After running

Send the screenshots in step order. Each Chapter IV figure and its description is written from what
the screenshot actually shows: test files, test counts, passes and failures, durations, and k6
response times.

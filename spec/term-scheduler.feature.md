# Automated Academic Year + Semester — Specification

> Feature scope (confirmed with user):
> - **Manual + auto-suggest**: admin keeps the existing manual "Update Global Term" picker; the system auto-generates upcoming terms so they appear in the picker without manual seed edits.
> - **On app/API startup**: a startup hook checks the term schedule and advances the active term if the current one has ended.

---

## Feature: Academic term auto-generation & startup advancement

### Rule of semester progression

The academic calendar cycles in a fixed order within an academic year:

| SemesterTerm | Display | Typical PH schedule |
|---|---|---|
| `FIRST_SEMESTER` | 1st Semester | Aug – Dec |
| `SECOND_SEMESTER` | 2nd Semester | Jan – May |
| `SUMMER` | Summer | May – Jul |

The academic year label `"YYYY-YYYY"` (e.g. `2025-2026`) stays constant for FIRST and SECOND semester, and rolls over when advancing **out of** `SUMMER` (i.e. into the next year's `FIRST_SEMESTER`).

### Scenario: server computes the next semester in the cycle

```gherkin
Given the current term is "2025-2026" FIRST_SEMESTER
When the next semester is derived
Then the next term is "2025-2026" SECOND_SEMESTER

Given the current term is "2025-2026" SECOND_SEMESTER
When the next semester is derived
Then the next term is "2025-2026" SUMMER

Given the current term is "2025-2026" SUMMER
When the next semester is derived
Then the next term is "2026-2027" FIRST_SEMESTER
```

### Scenario: autocomplete generates the upcoming chain of terms

```gherkin
Given only one term exists: "2025-2026" FIRST_SEMESTER (active)
When "suggest <N>" missing terms are generated from the latest existing term
Then the server inserts
  | academicYear | term             | isActive |
  | 2025-2026    | SECOND_SEMESTER  | false    |
  | 2025-2026    | SUMMER           | false    |
  | 2026-2027    | FIRST_SEMESTER   | false    |
And existing terms are left untouched
And each generated term has a startDate and endDate
And the unique constraint (academicYear, term) is not violated by re-running the same suggest
```

### Scenario: generating terms is idempotent

```gherkin
Given terms 2025-2026 FIRST_SEMESTER .. 2025-2026 SUMMER already exist
When suggest generation runs again
Then no duplicate term rows are created
And no existing term is re-activated
```

### Scenario: startup auto-advances when the active term has ended

```gherkin
Given the active term "2025-2026" FIRST_SEMESTER has endDate in the past
And its successor "2025-2026" SECOND_SEMESTER exists (inactive)
When the server starts
Then the active term becomes "2025-2026" SECOND_SEMESTER
And "2025-2026" FIRST_SEMESTER is no longer active
```

### Scenario: startup does not advance when the active term is ongoing

```gherkin
Given the active term "2025-2026" FIRST_SEMESTER has endDate in the future
When the server starts
Then the active term remains "2025-2026" FIRST_SEMESTER
```

### Scenario: startup advances and provisions student requirements

```gherkin
Given active term "2025-2026" FIRST_SEMESTER has ended
And successor "2025-2026" SECOND_SEMESTER exists but has no student requirements
And student 903111222 has an ACTIVE profile
When the server starts (auto-advance runs)
Then a PENDING StudentRequirement row exists for student 903111222
  for every requirementDefinition in the new active term
```

### Scenario: admin can create a term manually (POST /terms)

```gherkin
Given an admin is authenticated
When the admin POSTs a new term { academicYear: "2026-2027", term: "SECOND_SEMESTER" }
Then the term is created with isActive false
And the response returns the created term

Given a non-admin user (student/org) is authenticated
When the same POST is attempted
Then the server responds 403
```

### Scenario: admin can activate any existing term (existing behavior preserved)

```gherkin
Given terms 2025-2026 FIRST_SEMESTER (active) and 2025-2026 SECOND_SEMESTER (inactive) exist
When the admin PATCHes /terms/:id/activate for SECOND_SEMESTER
Then SECOND_SEMESTER becomes active
And FIRST_SEMESTER becomes inactive
```

### Scenario: System Management tab shows generated (suggested) terms

```gherkin
Given the System Management tab is open with seed terms 2025-2026 FIRST_SEMESTER only
When startup has suggested missing terms
Then "2025-2026 2nd semester", "2025-2026 summer", "2026-2027 1st semester" appear in the Academic Period dropdown
And the currently active label shows "2025-2026 1st semester"
```

### Scenario: System Management tab provides a "Suggest Next Terms" action

```gherkin
Given the admin is on the System Management tab
When the admin clicks "Suggest Terms"
Then the server generates missing upcoming terms
And the Academic Period dropdown refreshes to include the new terms
And a success message is shown
```

---

## Acceptance criteria (non-functional)

- `npm run build` (tsc) passes.
- `npm run lint` (eslint) passes.
- `npm test` passes, including the new term-scheduler scenarios below.
- Startup hook failure does not crash the server: if the DB is unreachable or the check throws, the API still boots and logs an error.

## Test mapping

Each Gherkin `Scenario` maps to a vitest suite in `server/src/__tests__/term-scheduler.test.ts`:

| Scenario | Test |
|---|---|
| next semester in cycle | `deriveNextTerm chain: FIRST→SECOND→SUMMER→next-year FIRST` |
| autocomplete generaates chain | `suggestTerms inserts missing chain, leaves existing untouched` |
| generating is idempotent | `suggestTerms is idempotent` |
| startup advances ended term | `startup auto-advances when active term ended` |
| startup does not advance ongoing | `startup leaves ongoing term active` |
| startup provisions requirements | `startup provisions student requirements on advance` |
| admin creates term | `POST /terms (admin ok, non-admin 403)` |
| existing activation preserved | `PATCH /terms/:id/activate still works` |
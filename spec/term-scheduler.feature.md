# Academic Term Management — Specification

> Feature scope (confirmed with user):
> - **Manual add/edit**: the admin fully controls academic terms — add a term with an explicit academic year + semester + start/end months, or edit an existing term's year/semester/months.
> - **Generate full year**: a button creates all 3 terms (1st Sem, 2nd Sem, Summer) for a chosen academic year at once; the admin then edits each term's months.
> - **On app/API startup**: a startup hook advances the active term only when the current one's end date has passed (no auto-creation).

---

## Feature: Manual academic term management

### Rule of semester progression

The academic calendar cycles in a fixed order within an academic year:

| SemesterTerm | Display | Default PH schedule |
|---|---|---|
| `FIRST_SEMESTER` | 1st Semester | Aug – Dec |
| `SECOND_SEMESTER` | 2nd Semester | Jan – May (next calendar year) |
| `SUMMER` | Summer | May – Jul (next calendar year) |

The academic year label `"YYYY-YYYY"` (e.g. `2025-2026`) stays constant for FIRST and SECOND semester, and rolls over when advancing **out of** `SUMMER` (i.e. into the next year's `FIRST_SEMESTER`). The 3-term chain drives both auto-advance and the "Generate Full Year" action.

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

### Scenario: default calendar dates per term (used when months are omitted)

```gherkin
Given an academic year "2025-2026"
Then FIRST_SEMESTER defaults to 2025-08-01 .. 2025-12-31
And SECOND_SEMESTER defaults to 2026-01-01 .. 2026-05-31
And SUMMER defaults to 2026-05-01 .. 2026-07-31
```

### Scenario: admin adds a term manually (POST /terms)

```gherkin
Given an admin is authenticated
When the admin POSTs { academicYear: "2026-2027", term: "SECOND_SEMESTER",
                        startDate: "2027-01-01", endDate: "2027-05-31" }
Then the term is created with isActive false and those exact dates

When the admin POSTs { academicYear: "2026-2027", term: "FIRST_SEMESTER" } (no dates)
Then the term is created using the default PH calendar dates

Given a non-admin user (student/org) is authenticated
When the same POST is attempted
Then the server responds 403

Given an existing (academicYear, term) pair
When the same pair is POSTed again
Then the server responds 409
```

### Scenario: admin edits an existing term (PATCH /terms/:id)

```gherkin
Given a term exists
When the admin PATCHes { academicYear, term, startDate, endDate }
Then the term is updated with the new values

When the PATCH changes the (academicYear, term) to one that already exists
Then the server responds 409

Given no term with that id exists
When the admin PATCHes it
Then the server responds 404
```

### Scenario: admin generates a full year (POST /terms/generate-year)

```gherkin
Given an academic year "2026-2027" has no terms
When the admin POSTs /terms/generate-year { academicYear: "2026-2027" }
Then 1st, 2nd, and Summer terms are created (3 total) with default dates, all inactive

When the same year is generated again
Then 0 additional terms are created (idempotent)
And the unique constraint (academicYear, term) is not violated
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

### Scenario: startup advances and provisions requirements only for enrolled students

```gherkin
Given active term "2025-2026" FIRST_SEMESTER has ended
And successor "2025-2026" SECOND_SEMESTER exists but has no student requirements
And student 903111222 has an ACTIVE profile
  and an EnrollmentRecord for the successor with isEnrolled = true
And student 903111333 has an ACTIVE profile
  but no EnrollmentRecord for the successor
When the server starts (auto-advance runs)
Then a PENDING StudentRequirement row exists for student 903111222
  for every requirementDefinition in the new active term
And no StudentRequirement row exists for student 903111333
```

### Scenario: admin can activate any existing term (existing behavior preserved)

```gherkin
Given terms 2025-2026 FIRST_SEMESTER (active) and 2025-2026 SECOND_SEMESTER (inactive) exist
When the admin PATCHes /terms/:id/activate for SECOND_SEMESTER
Then SECOND_SEMESTER becomes active
And FIRST_SEMESTER becomes inactive
```

### Scenario: System Management tab manages terms

```gherkin
Given the admin is on the System Management tab
When the admin fills the "Add Academic Term" form (academic year, semester, start month, end month)
Then the term appears in the term list

When the admin enters an academic year in "Generate Full Year" and clicks "Generate All 3 Terms"
Then 1st, 2nd, and Summer terms appear in the term list

When the admin clicks "Edit" on a term row
Then the form is pre-filled with that term's values and the button reads "Save Changes"

When the admin changes the months and clicks "Save Changes"
Then the stored start/end dates are updated
```

---

## Acceptance criteria (non-functional)

- `npm run build` (tsc) passes.
- `npm run lint` (eslint) passes.
- `npm test` passes, including the term-scheduler scenarios below.
- Startup hook failure does not crash the server: if the DB is unreachable or the check throws, the API still boots and logs an error.

## Test mapping

Each Gherkin `Scenario` maps to a vitest suite in `server/src/__tests__/term-scheduler.test.ts`:

| Scenario | Test |
|---|---|
| next semester in cycle | `deriveNextTerm chain: FIRST→SECOND→SUMMER→next-year FIRST` |
| default calendar dates | `computeTermDates assigns PH-calendar start/end per term` |
| add term manually | `POST /terms` (explicit dates — 201), (default dates — 201), (non-admin 403), (duplicate 409) |
| edit existing term | `PATCH /terms/:id` (update ok, 409 conflict, 404 missing) |
| generate full year | `generateFullYear creates all 3 terms, idempotent` + `POST /terms/generate-year (admin, creates 3)` |
| startup advances ended term | `autoAdvanceActiveTerm advances when active term ended` |
| startup does not advance ongoing | `autoAdvanceActiveTerm leaves ongoing term active` |
| startup provisions requirements only for enrolled students | `autoAdvanceActiveTerm provisions requirements only for students officially enrolled in the successor term` |
| existing activation preserved | `PATCH /terms/:id/activate still works` |
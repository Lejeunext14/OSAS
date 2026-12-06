# Evaluator Review Recommendations — 2026-12-05

Companion to the roadmap-vs-code audit performed at commit `3e08152`.
No code or documentation was changed when this review was written.

## First decision: declare the source of truth

Before touching docs or code, decide which authority wins when they disagree:

1. **SAS decision log** (consultation plan, Nov 23) — says violations hidden by default, scope controlled by SAS.
2. **Evaluator feedback** (commit `3e08152`, Dec 1) — re-enabled org violation access and org-owned requirements.

Recommendation: **use the evaluator build as the demo baseline, but declare the SAS decisions as the policy baseline**, and record every place the demo departs from policy as "pending SAS confirmation." This is honest for evaluation and avoids documenting behavior you may have to retract.

## Priority 0 — Fix the two contradictions that can hurt you in a demo

1. **Make violation visibility one rule everywhere.**
   - Choose one: hidden-unless-opted-in (SAS) or orgs see their own filed records (evaluator).
   - Then align `GET /violations`, `GET /students`, and `GET /students/:id`, and either restore `showViolations` or delete the flag and its admin toggle.
   - Right now the list endpoint leaks every violation in scope while the detail endpoint correctly scopes to the org. That inconsistency is defensible neither way.

2. **Close the requirement-scope permission hole.**
   - An organization currently can create a requirement with `scope: ALL_STUDENTS`, applying it to the whole student body.
   - Recommendation: organizations may choose only `ORG_MEMBERS` (and maybe `COURSE` if SAS approves); `ALL_STUDENTS` and `targetCourse` changes should be ADMIN-only.
   - Also reject `ORG_MEMBERS` on global definitions where `orgId` is null, since it currently applies to nobody.

3. **Re-sync, don't just edit.** When an admin or org changes `scope` or `targetCourse`, either re-run assignment or explicitly block the edit until the cleanup script is run. Silent stale rows are the kind of thing an evaluator finds by comparing two screens.

## Priority 1 — Resolve semantics before adding features

4. **Decide what `isMandatory` means.** Today it is stored and shown but ignored by both assignment and clearance math. Either make non-mandatory requirements excluded from "Not Cleared" and progress, or remove the toggle. Do not leave a control that promises behavior the engine ignores.

5. **Unify enrollment truth.** `isEnrolled` and `approvalStatus` can disagree, and the submission gate checks only `isEnrolled`. Recommendation: treat `approvalStatus === APPROVED` as the single gate for requirements and submissions, with `isEnrolled` as a derived/legacy mirror. Also decide whether historical-mode login is intentional; if yes, document it as a supported state, not a side effect.

6. **Require `termId` in import validation too**, not just execution. The preview currently cannot reflect term-specific decisions, and the roadmap claims otherwise. Either pass the term through `/validate` or narrow the doc claim to execution.

## Priority 2 — Fix report-page behavior that contradicts its roadmap

7. **Replace delete-first row actions with navigation first.** Every grand-table row currently offers deletion, and none links to `/admin/students/:id`. For an accreditation/audit report, inspect should be the primary action; deletion should be deliberate and secondary.

8. **Add the three missing report capabilities in this order:** per-student import provenance (`importedAt` / batch), roster filters (course, department, year, section, status), then imported-vs-preexisting analytics. These are the items the roadmap still lists as open, and they are more valuable than the optional archive-preview Phase 2/3 work.

9. **Keep the export honest.** Per-batch sheets partially satisfy the "Import History" promise, but there is no metadata sheet. Either add one or change the doc to say exports include per-batch row sheets.

## Priority 3 — Reconcile the documents, not the code

10. **Update these specific claims rather than rewriting whole roadmaps:**
    - Consultation plan: "org requirement definitions are ADMIN-only / org UI read-only" -> now false.
    - Consultation plan: "violations hidden by default" -> now partly false; `showViolations` is dead.
    - Consultation plan: "roster unioned with requirement activity" -> no longer unioned.
    - Panel roadmap: `checkInMethod`, `appealStatus`, `PENDING_REVIEW`, `verifiedAt` -> not in schema; `idValidatedAt` replaced the last one.
    - System review: "Organization Deactivation" -> now archive + 30-day purge, not a simple status toggle.
    - Report architecture: "Organization Archive untouched" -> the preview modal was deliberately extended.
    - README: "organizations see only their own members" -> true in the UI flow, not true for the `GET /students` payload.

11. **Stop using "COMPLETED" without evidence.** B3/B4 have every sub-item checked but the parent box unchecked; README lists 5 test suites while there are 17. A single "status as of commit" line with the commit hash and what was actually run would prevent this drift.

## What not to do yet

- Do not add eligibility rules, a dedicated enrollment screen, or archive preview Phase 2 until the P0 policy conflicts are settled — they depend on decisions that are still moving.
- Do not rewrite all roadmap docs now. Fix the false claims and add a short "evaluator deltas" section; a full re-baseline is wasted effort while SAS confirmation is pending.
- Do not treat the evaluator commit as proof that org violation access is approved. It is a build decision, not an SAS decision.

## Suggested sequence

1. Decide violation policy and scope permissions (one meeting, no code).
2. Apply the small guards and re-sync behavior.
3. Fix report row actions and provenance.
4. Patch the false doc claims and record the decision log.
5. Only then resume the older roadmaps' open items.

## P0 decisions applied

- Violation policy: organizations see only the violation records they filed; campus-wide derived Good Moral and disciplinary standing stay ADMIN-only.
- Requirement scope: organization accounts create only membership-scoped requirements (SSG keeps its campus-wide default); only ADMIN may set `ALL_STUDENTS` or `targetCourse`.
- Assignment re-sync: changing scope or target course now reconciles existing `PENDING` student requirements for the active term instead of leaving stale rows.

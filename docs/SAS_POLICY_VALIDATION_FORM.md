# SAS Office Policy Validation Form (DRAFT)

> **Purpose:** Structured validation interview with the SAS Director to confirm, amend, and formally freeze the rule parameters implemented by OMSCSync. Each default below is the **current live behavior** of the system. The interview outcome is the source of truth against which the hardcoded rules are translated into configurable rule sets (Recommendation 4, "SAS Office Verification & Rule Approval").
>
> **Status:** DRAFT — not yet signed. Use during the scheduled SAS Director interview; the Director's answers finalize this form, and sign-off in Section F freezes the parameters.

---

## 0. Session Metadata

| Field | Entry |
|---|---|
| Date of validation interview | _________________________ |
| Office / Campus | _________________________ |
| Interviewee (SAS Director) | _________________________ |
| Interviewee role / title | _________________________ |
| Interviewer / Recorder | _________________________ |

---

## 1. Good Moral Eligibility Rules

> Source of current behavior: `server/src/services/ruleEngine.service.ts:232-314` (`evaluateGoodMoralEligibility`). Statuses: `ELIGIBLE`, `REQUIRES_INTERVIEW`, `DISQUALIFIED`, `IN_SETTLEMENT`.

**Instruction:** For each rule, mark [ ] Confirm or [ ] Amend, and enter the amended parameter in the "Amended/Notes" column. Unmarked rows are assumed pending (not frozen).

### 1.1 Severity disqualification
| # | Current rule | Confirm | Amend | Amended value / Notes |
|---|---|---|---|---|
| 1 | Student has **any unresolved** violation of severity `MAJOR` or `GRAVE` → status **DISQUALIFIED** (certificate cannot be issued; case referred to SAS Disciplinary Committee). | [ ] | [ ] | _________________________ |
| 2 | Student has any violation with status `UNDER_INVESTIGATION` → **REQUIRES_INTERVIEW** (issuance held pending resolution). | [ ] | [ ] | _________________________ |
| 3 | Student has any `ACTIVE_RECORD` violation of severity `MODERATE` or `MINOR` → **IN_SETTLEMENT** (must complete sanctions / community service first). | [ ] | [ ] | _________________________ |
| 4 | Student has a **resolved** (non-expunged) `MAJOR`/`GRAVE` record → **REQUIRES_INTERVIEW** (SAS Director discretionary clearance endorsement). | [ ] | [ ] | _________________________ |
| 5 | Otherwise → **ELIGIBLE** (certificate may be issued automatically). | [ ] | [ ] | _________________________ |

### 1.2 Severity scale
| # | Current rule | Confirm | Amend | Amended / Notes |
|---|---|---|---|---|
| 6 | Four levels exist: `MINOR`, `MODERATE`, `MAJOR`, `GRAVE`. | [ ] | [ ] | _________________________ |
| 7 | Severity is assigned at record creation (by SAS staff) and is immutable thereafter. | [ ] | [ ] | _________________________ |

### 1.3 Record lifecycle
| # | Current rule | Confirm | Amend | Amended / Notes |
|---|---|---|---|---|
| 8 | Record statuses allowed: `UNDER_INVESTIGATION`, `ACTIVE_RECORD`, `RESOLVED`, `DISMISSED`, `EXPUNGED`. | [ ] | [ ] | _________________________ |
| 9 | Only an **EXPUNGED** major/grave record releases a student from the Director-interview requirement (Rule 4). | [ ] | [ ] | _________________________ |
| 10 | Official grounds for **expungement** (policy reference/conditions): | [ ] | [ ] | _________________________ |

### 1.4 Open questions for the interview
1. Does the university maintain an official *matriz de sanciones* (sanction matrix) per violation? If yes, please attach it — the severity scale should map to it.
2. Who may authorize certificate issuance: Director only, or delegated deputies?
3. What is the official target turnaround time for Good Moral issuance? (Current system measures verifier turnaround but sets no target.) Target: __________ days.
4. Should **attendance compliance** gate certificate issuance (e.g., a minimum attendance %), or remain advisory? If gated, specify the threshold and which events count. Threshold: ____%

---

## 2. Name Matching & Data Import Policy

> Source of current behavior: `server/src/services/dataIntegration.service.ts` — pre-import mismatch detection, per-row resolution actions, and `NAME_DISCREPANCY_RESOLVED` / `NAME_DISCREPANCY_FLAGGED` audit events.

| # | Current rule | Confirm | Amend | Amended / Notes |
|---|---|---|---|---|
| 11 | Imported name differing from the existing profile (fuzzy match below threshold) is **not auto-renamed**; SAS staff choose per row. | [ ] | [ ] | _________________________ |
| 12 | `Update Profile Name`: incoming name becomes the profile name; the old name is always retained in the profile's `aliasList`. | [ ] | [ ] | _________________________ |
| 13 | `Keep Both as Alias`: profile name is untouched; incoming name is appended to `aliasList`. | [ ] | [ ] | _________________________ |
| 14 | `Flag for SAS Review`: no record is created; the mismatch is logged and excluded from the batch (batch still succeeds). | [ ] | [ ] | _________________________ |
| 15 | **Unresolved** mismatches block the import with an error naming the exact rows (no partial-name guessing). | [ ] | [ ] | _________________________ |
| 16 | Student profile operates on an authoritative identifier: the official **school ID** (`schoolId`), never on the name. | [ ] | [ ] | _________________________ |

---

## 3. Attendance Compliance Rules

> Source of current behavior: `server/src/services/attendance.service.ts:49` (`computeAttendanceCompliance`) and `server/src/services/ruleEngine.service.ts:320`.

| # | Current rule | Confirm | Amend | Amended / Notes |
|---|---|---|---|---|
| 17 | Counted events = `MANDATORY` + `ADMINISTRATIVE` events plus events of the student's active organizations. | [ ] | [ ] | _________________________ |
| 18 | Attendance rates: global, mandatory-only, and per-organization, each = `PRESENT` ÷ eligible events. | [ ] | [ ] | _________________________ |
| 19 | `LATE` counts as attended for compliance purposes. | [ ] | [ ] | _________________________ |
| 20 | Compliance feeds the organizations' engagement analytics page (advisory, not a certificate gate). | [ ] | [ ] | _________________________ |

---

## 4. Reporting & Verification

| # | Current rule | Confirm | Amend | Amended / Notes |
|---|---|---|---|---|
| 21 | Decision-support view exposes violations by severity/department/year-level and Good Moral eligibility breakdown (eligible / requires interview / in settlement / disqualified). | [ ] | [ ] | _________________________ |
| 22 | Audit log records every violation, resolution action, name flag, and import batch (who, what, when). | [ ] | [ ] | _________________________ |

---

## 5. Freeze & Configuration

**Instruction:** After the interview, tick the applicable statements (Director's decision):
- [ ] The rules marked **Confirm** above are adopted verbatim as the official SAS policy parameters.
- [ ] The amended parameters in Section 1 replace their current defaults and are adopted **as amended**.
- [ ] OMSCSync should expose these parameters as a **configurable rule set** (admin-editable) rather than hardcoded values.
- [ ] Rule changes require a re-run of this form and a new Director sign-off; the system should keep the sign-off on record (audit log).

---

## 6. SAS Office Sign-Off

I confirm that the rules marked as "Confirm" above reflect current Student Affairs Office policy, and any "Amend" entries are my approved revisions to be frozen as the official OMSCSync rule parameters.

| | |
|---|---|
| Name / Title | _________________________ |
| Signature | _________________________ |
| Date | _________________________ |
| Official remarks | _________________________ |

---

## 7. Follow-Up

- [ ] Convert frozen parameters into a configurable rule set (Recommendation 4) — owner: system team, on sign-off.
- [ ] Attach official sanction matrix / referenced policy documents to this form.
- [ ] Update `docs/PANEL_RECOMMENDATIONS_ROADMAP.md` D2 status from DRAFT to SIGNED after this form is completed.
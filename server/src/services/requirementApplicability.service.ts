import { RequirementScope } from '@prisma/client';

/**
 * Minimal shape of a RequirementDefinition needed to decide applicability.
 * Keeping it structural lets callers pass Prisma results, partial selects, or
 * plain objects in tests.
 */
export interface ApplicabilityDefinition {
  orgId: string | null;
  targetCourse: string | null;
  targetStatus?: string | null;
  scope?: RequirementScope | string | null;
  /** Owning org code, when known. SSG is campus-wide (all students). */
  orgCode?: string | null;
}

export interface ApplicabilityContext {
  course?: string | null;
  status?: string | null;
  /** Org ids where the student has an ACTIVE membership. */
  activeOrgIds?: ReadonlySet<string> | readonly string[];
}

/**
 * Resolve the effective scope. Null keeps the legacy derivation so existing
 * definitions behave sensibly before they are explicitly classified:
 *   - org-owned        -> ORG_MEMBERS
 *   - course-targeted  -> COURSE
 *   - otherwise        -> ALL_STUDENTS
 */
export function resolveRequirementScope(def: ApplicabilityDefinition): RequirementScope {
  // SSG is the campus-wide student government: its requirements apply to every
  // student, never only to its members (decision 2026-11-23).
  if (def.orgCode?.toUpperCase() === 'SSG') return RequirementScope.ALL_STUDENTS;
  if (def.scope === RequirementScope.ALL_STUDENTS) return RequirementScope.ALL_STUDENTS;
  if (def.scope === RequirementScope.COURSE) return RequirementScope.COURSE;
  if (def.scope === RequirementScope.ORG_MEMBERS) return RequirementScope.ORG_MEMBERS;

  if (def.orgId) return RequirementScope.ORG_MEMBERS;
  if (def.targetCourse) return RequirementScope.COURSE;
  return RequirementScope.ALL_STUDENTS;
}

function hasActiveMembership(orgId: string, ctx: ApplicabilityContext): boolean {
  const ids = ctx.activeOrgIds;
  if (!ids) return false;
  if (ids instanceof Set) return ids.has(orgId);
  return (ids as readonly string[]).includes(orgId);
}

/**
 * The single applicability rule. Used by assignment, checklist reads, and
 * progress calculations so they cannot drift apart again.
 *
 * Status-scoped definitions (e.g. the GRADUATED-only yearbook claim) are
 * filtered only when the student's status is known; callers that bind status
 * definitions use RuleEngineService.syncStatusRequirements instead.
 */
export function requirementAppliesToStudent(
  def: ApplicabilityDefinition,
  ctx: ApplicabilityContext
): boolean {
  if (def.targetStatus && ctx.status && def.targetStatus !== ctx.status) return false;

  switch (resolveRequirementScope(def)) {
    case RequirementScope.ORG_MEMBERS:
      return !!def.orgId && hasActiveMembership(def.orgId, ctx);
    case RequirementScope.COURSE:
      return !def.targetCourse || def.targetCourse === ctx.course;
    case RequirementScope.ALL_STUDENTS:
    default:
      return true;
  }
}

export function activeOrgIdSet(
  memberships: ReadonlyArray<{ orgId: string; status: string }>
): Set<string> {
  return new Set(
    memberships.filter((m) => m.status === 'ACTIVE').map((m) => m.orgId)
  );
}

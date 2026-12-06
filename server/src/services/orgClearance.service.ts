import { prisma } from '../lib/prisma.js';
import { Organization, RequirementDefinition, ReqStatus, RequirementScope, UserRole, Prisma } from '@prisma/client';
import { resolveRequirementScope } from './requirementApplicability.service.js';
import { resolveTermRoster } from './termRoster.service.js';

/**
 * Maps each seeded organization to the requirement definition that represents
 * its official clearance sign-off. Keys are the uppercased org code.
 *
 * - SSG  -> req_ssg  (every student)
 * - PADC -> req_padc (BSIT)
 * - OM   -> req_joes (BSBA-OM, Operations Management Society)
 * - FM   -> req_jfms (BSBA-FM, Junior Financial Management Society)
 * - BEEd -> req_ymo  (Young Mentors Organization)
 * - BSOA -> req_oeas (Office of Educational... / BSOA)
 *
 * Orgs created at runtime outside the seed fall back to the previous
 * heuristics: an exact `req_<orgCode>` match, then a name-contains match.
 */
const ORG_CLEARANCE_CODE: Record<string, string> = {
  SSG: 'req_ssg',
  PADC: 'req_padc',
  OM: 'req_joes',
  FM: 'req_jfms',
  BEED: 'req_ymo',
  BSOA: 'req_oeas',
};

export async function resolveOrganizationRequirementDef(
  org: Pick<Organization, 'id' | 'orgCode'>
): Promise<RequirementDefinition | null> {
  const overrideCode = ORG_CLEARANCE_CODE[org.orgCode.toUpperCase()];
  if (overrideCode) {
    const def = await prisma.requirementDefinition.findUnique({ where: { code: overrideCode } });
    if (def) return def;
  }

  const byCode = await prisma.requirementDefinition.findFirst({
    where: { code: `req_${org.orgCode.toLowerCase()}` },
  });
  if (byCode) return byCode;

  return prisma.requirementDefinition.findFirst({
    where: { name: { contains: org.orgCode, mode: 'insensitive' } },
  });
}

/**
 * Assigns one org requirement to every student it applies to for the given
 * term, as PENDING records.
 *
 * Applicability follows the requirement scope (decision 2026-11-23):
 *   - ORG_MEMBERS (default for org-owned defs): ACTIVE members only.
 *   - COURSE: students of the requirement/org target course.
 *   - ALL_STUDENTS: every student (e.g. campus-wide SSG requirements).
 *
 * Course enrollment alone never grants an org requirement; that union was the
 * source of non-members seeing club fees.
 */
async function resolveApplicableStudentIds(
  org: Pick<Organization, 'id' | 'orgCode' | 'targetCourse'>,
  def: Pick<RequirementDefinition, 'id' | 'targetCourse' | 'orgId' | 'scope'>,
  db: Prisma.TransactionClient | typeof prisma
): Promise<string[]> {
  const scope = resolveRequirementScope({ ...def, orgCode: org.orgCode });

  if (scope === RequirementScope.ALL_STUDENTS) {
    const students = await db.user.findMany({
      where: { role: UserRole.STUDENT },
      select: { id: true },
    });
    return students.map((s) => s.id);
  }

  if (scope === RequirementScope.COURSE) {
    const course = def.targetCourse || org.targetCourse || null;
    if (!course) return [];
    const students = await db.user.findMany({
      where: { role: UserRole.STUDENT, profile: { course } },
      select: { id: true },
    });
    return students.map((s) => s.id);
  }

  const members = await db.orgMembership.findMany({
    where: { orgId: org.id, status: 'ACTIVE' },
    select: { userId: true },
  });
  return members.map((m) => m.userId);
}

export async function assignOrgRequirementToStudents(
  org: Pick<Organization, 'id' | 'orgCode' | 'targetCourse'>,
  def: Pick<RequirementDefinition, 'id' | 'targetCourse' | 'orgId' | 'scope'>,
  termId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma
): Promise<number> {
  const studentIds = await resolveApplicableStudentIds(org, def, db);
  if (studentIds.length === 0) return 0;

  const result = await db.studentRequirement.createMany({
    data: studentIds.map((studentId) => ({
      studentId,
      requirementId: def.id,
      termId,
      status: ReqStatus.PENDING,
    })),
    skipDuplicates: true,
  });

  return result.count;
}

/**
 * Reconciles an existing requirement definition with its current scope after
 * the scope or target course changes. Adds PENDING rows for newly eligible
 * students and removes PENDING rows for students who no longer qualify.
 * Verified and submitted rows are preserved as history.
 */
export async function reconcileOrgRequirementAssignments(
  org: Pick<Organization, 'id' | 'orgCode' | 'targetCourse'>,
  def: Pick<RequirementDefinition, 'id' | 'targetCourse' | 'orgId' | 'scope'>,
  termId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma
): Promise<{ added: number; removed: number }> {
  const studentIds = await resolveApplicableStudentIds(org, def, db);
  let added = 0;

  if (studentIds.length > 0) {
    const created = await db.studentRequirement.createMany({
      data: studentIds.map((studentId) => ({
        studentId,
        requirementId: def.id,
        termId,
        status: ReqStatus.PENDING,
      })),
      skipDuplicates: true,
    });
    added = created.count;
  }

  const removed = await db.studentRequirement.deleteMany({
    where: {
      requirementId: def.id,
      termId,
      status: ReqStatus.PENDING,
      ...(studentIds.length > 0 ? { studentId: { notIn: studentIds } } : {}),
    },
  });

  return { added, removed: removed.count };
}

/**
 * Backfills PENDING requirement records for org requirements created before
 * assignment existed. Idempotent (skipDuplicates), so it is safe to run on
 * every read of the org's requirement list.
 */
export async function backfillOrgRequirementAssignments(
  org: Pick<Organization, 'id' | 'orgCode' | 'targetCourse'>,
  termId: string
): Promise<void> {
  const defs = await prisma.requirementDefinition.findMany({ where: { orgId: org.id } });
  for (const def of defs) {
    await assignOrgRequirementToStudents(org, def, termId);
  }
}

export interface OrgChecklistRow {
  studentId: string;
  schoolId: string;
  name: string;
  course: string | null;
  year: string | null;
  section: string | null;
  status: ReqStatus;
  requirementId: string | null;
  verifiedAt: Date | null;
  remarks: string | null;
}

export interface OrgChecklistPayload {
  organization: string;
  orgCode: string;
  activeTermLabel: string;
  requirementName: string;
  /** Resolved clearance definition for this org, when one matches. */
  requirementDefinitionId: string | null;
  requirementCode: string | null;
  checklist: OrgChecklistRow[];
}

export interface OrgChecklistFilters {
  year?: string;
  course?: string;
  section?: string;
  termId?: string;
}

export async function getOrgClearanceChecklist(
  org: Organization,
  filters: OrgChecklistFilters = {},
  termId?: string
): Promise<OrgChecklistPayload | null> {
  let targetTerm = null;
  const requestedTermId = termId || filters.termId;
  if (requestedTermId) {
    targetTerm = await prisma.academicTerm.findUnique({ where: { id: requestedTermId } });
  }
  if (!targetTerm) {
    targetTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  }
  if (!targetTerm) return null;

  // When a term is explicitly requested, the checklist has to cover exactly the
  // students who are official for that term. Without this the same roster of
  // members showed up for every semester: each row just read its requirement
  // record for the term (or defaulted to PENDING), so switched terms produced
  // identical cleared/pending totals.
  const termRoster = requestedTermId ? await resolveTermRoster(targetTerm.id) : null;

  const reqDef = await resolveOrganizationRequirementDef(org);
  const scope = reqDef
    ? resolveRequirementScope({ ...reqDef, orgCode: org.orgCode })
    : RequirementScope.ORG_MEMBERS;

  const profileWhere: Prisma.ProfileWhereInput = {};
  if (filters.course) profileWhere.course = filters.course;
  else if (scope === RequirementScope.COURSE) profileWhere.course = reqDef?.targetCourse || org.targetCourse;

  if (filters.year) profileWhere.yearLevel = filters.year;
  if (filters.section) profileWhere.section = filters.section;

  const students = await prisma.user.findMany({
    where: {
      role: UserRole.STUDENT,
      ...(termRoster ? { id: { in: termRoster.studentIds } } : {}),
      ...(scope === RequirementScope.ORG_MEMBERS
        ? { memberships: { some: { orgId: org.id, status: 'ACTIVE' } } }
        : {}),
      profile: Object.keys(profileWhere).length > 0 ? profileWhere : undefined,
    },
    include: {
      profile: true,
      requirements: {
        where: {
          termId: targetTerm.id,
          requirementId: reqDef?.id,
        },
      },
    },
    orderBy: { profile: { lastName: 'asc' } },
  });

  const checklist: OrgChecklistRow[] = students.map((st) => {
    const reqRecord = st.requirements[0];
    return {
      studentId: st.id,
      schoolId: st.profile?.schoolId || st.loginId,
      name: `${st.profile?.firstName || ''} ${st.profile?.lastName || ''}`.trim(),
      course: st.profile?.course ?? null,
      year: st.profile?.yearLevel ?? null,
      section: st.profile?.section ?? null,
      status: reqRecord?.status || ReqStatus.PENDING,
      requirementId: reqRecord?.id || null,
      verifiedAt: reqRecord?.verifiedAt || null,
      remarks: reqRecord?.remarks || null,
    };
  });

  return {
    organization: org.orgName,
    orgCode: org.orgCode,
    activeTermLabel: `${targetTerm.academicYear} ${targetTerm.term}`,
    requirementName: reqDef?.name || `${org.orgCode} Clearance`,
    requirementDefinitionId: reqDef?.id ?? null,
    requirementCode: reqDef?.code ?? null,
    checklist,
  };
}
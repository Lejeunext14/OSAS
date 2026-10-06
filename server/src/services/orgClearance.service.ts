import { prisma } from '../lib/prisma.js';
import { Organization, RequirementDefinition, ReqStatus, UserRole, Prisma } from '@prisma/client';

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

  const reqDef = await resolveOrganizationRequirementDef(org);

  const profileWhere: Prisma.ProfileWhereInput = {};
  if (filters.course) profileWhere.course = filters.course;
  else if (org.targetCourse) profileWhere.course = org.targetCourse;

  if (filters.year) profileWhere.yearLevel = filters.year;
  if (filters.section) profileWhere.section = filters.section;

  const students = await prisma.user.findMany({
    where: {
      role: UserRole.STUDENT,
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
    checklist,
  };
}
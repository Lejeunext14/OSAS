import { prisma } from '../lib/prisma';
import { Organization, RequirementDefinition } from '@prisma/client';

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
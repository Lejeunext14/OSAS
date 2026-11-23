/**
 * Phase 2 cleanup: remove PENDING requirement rows that no longer apply to the
 * student under the membership-scope rules (decision 2026-11-23).
 *
 * Safety properties:
 *   - DRY RUN by default. Nothing is deleted without `--apply`.
 *   - Only rows with status PENDING are considered. CLEARED / SUBMITTED /
 *     FLAGGED / DEFICIENT rows are never touched, preserving the audit trail.
 *   - Scoped to one term (the active term unless `--term` is given).
 *   - Seeded organization clearances that still have `orgId: null`
 *     (req_padc, req_joes, req_jfms, req_ymo, req_oeas) are evaluated against
 *     the org with the matching code, so drift is found before the definitions
 *     are reassigned. req_ssg is campus-wide and is never treated as a
 *     membership violation.
 *
 * Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/cleanup-inapplicable-requirements.ts
 *   ... -- --term "2025-2026 SECOND_SEMESTER"       # specific term (id or label)
 *   ... -- --apply                                  # actually delete
 *   ... -- --json                                   # machine-readable report
 */
import { prisma } from '../lib/prisma.js';
import {
  requirementAppliesToStudent,
  resolveRequirementScope,
} from '../services/requirementApplicability.service.js';
import { RequirementScope, ReqStatus } from '@prisma/client';

/** Seeded clearance codes expected to belong to an org but still unowned. */
const SEEDED_ORG_CLEARANCE: Record<string, string> = {
  req_ssg: 'SSG',
  req_padc: 'PADC',
  req_joes: 'OM',
  req_jfms: 'FM',
  req_ymo: 'BEED',
  req_oeas: 'BSOA',
};

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function main() {
  const apply = process.argv.includes('--apply');
  const asJson = process.argv.includes('--json');
  const termArg = argValue('--term');

  const terms = await prisma.academicTerm.findMany({
    orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
  });

  const term = termArg
    ? terms.find(
        (t) =>
          t.id === termArg ||
          `${t.academicYear} ${t.term}`.toLowerCase() === termArg.toLowerCase()
      )
    : terms.find((t) => t.isActive);

  if (!term) {
    throw new Error(
      termArg
        ? `Term not found: ${termArg}`
        : 'No active term found. Pass --term "<id or 2025-2026 SECOND_SEMESTER>".'
    );
  }

  const [definitions, orgs] = await Promise.all([
    prisma.requirementDefinition.findMany({
      include: { org: { select: { id: true, orgCode: true, orgName: true } } },
    }),
    prisma.organization.findMany({
      select: { id: true, orgCode: true, orgName: true },
    }),
  ]);

  const orgByCode = new Map(orgs.map((o) => [o.orgCode.toUpperCase(), o]));
  const defById = new Map(definitions.map((d) => [d.id, d]));

  const rows = await prisma.studentRequirement.findMany({
    where: { termId: term.id, status: ReqStatus.PENDING },
    select: {
      id: true,
      requirementId: true,
      student: {
        select: {
          loginId: true,
          profile: { select: { schoolId: true, course: true, status: true } },
          memberships: { select: { orgId: true, status: true } },
        },
      },
    },
  });

  const removable: Array<{
    rowId: string;
    requirementCode: string;
    requirementName: string;
    owner: string;
    student: string;
    course: string | null;
    reason: string;
  }> = [];

  for (const row of rows) {
    const def = defById.get(row.requirementId);
    if (!def) continue;

    const activeOrgIds = new Set(
      row.student.memberships
        .filter((m) => m.status === 'ACTIVE')
        .map((m) => m.orgId)
    );

    // Resolve the effective owner for seeded defs that are not yet assigned.
    const seededOwnerCode = def.orgId ? null : SEEDED_ORG_CLEARANCE[def.code] ?? null;
    const seededOrg = seededOwnerCode ? orgByCode.get(seededOwnerCode) : null;
    const effectiveOrgId = def.orgId ?? seededOrg?.id ?? null;
    const ownerCode = def.org?.orgCode ?? seededOwnerCode ?? null;

    const scope = resolveRequirementScope({
      orgId: effectiveOrgId,
      orgCode: ownerCode,
      targetCourse: def.targetCourse,
      targetStatus: def.targetStatus,
      scope: def.scope,
    });

    const applies = requirementAppliesToStudent(
      {
        orgId: effectiveOrgId,
        orgCode: ownerCode,
        targetCourse: def.targetCourse,
        targetStatus: def.targetStatus,
        scope,
      },
      {
        course: row.student.profile?.course ?? null,
        status: row.student.profile?.status ?? null,
        activeOrgIds,
      }
    );

    if (applies) continue;

    const reason =
      scope === RequirementScope.ORG_MEMBERS
        ? 'NOT_AN_ACTIVE_MEMBER'
        : scope === RequirementScope.COURSE
          ? 'OUTSIDE_TARGET_COURSE'
          : 'STATUS_SCOPE_MISMATCH';

    removable.push({
      rowId: row.id,
      requirementCode: def.code,
      requirementName: def.name,
      owner: ownerCode ?? 'GLOBAL',
      student: row.student.profile?.schoolId ?? row.student.loginId,
      course: row.student.profile?.course ?? null,
      reason,
    });
  }

  const byRequirement = removable.reduce<
    Record<string, { name: string; owner: string; reason: string; count: number; sample: string[] }>
  >((acc, row) => {
    acc[row.requirementCode] ??= {
      name: row.requirementName,
      owner: row.owner,
      reason: row.reason,
      count: 0,
      sample: [],
    };
    acc[row.requirementCode].count += 1;
    if (acc[row.requirementCode].sample.length < 5) {
      acc[row.requirementCode].sample.push(`${row.student} (${row.course ?? 'no course'})`);
    }
    return acc;
  }, {});

  let deleted = 0;
  if (apply && removable.length > 0) {
    const result = await prisma.studentRequirement.deleteMany({
      where: {
        id: { in: removable.map((row) => row.rowId) },
        status: ReqStatus.PENDING,
      },
    });
    deleted = result.count;
  }

  const report = {
    mode: apply ? 'APPLY' : 'DRY_RUN',
    term: { id: term.id, label: `${term.academicYear} ${term.term}` },
    pendingRowsScanned: rows.length,
    removableRows: removable.length,
    deleted: apply ? deleted : 0,
    byRequirement,
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\nCleanup ${apply ? 'APPLY' : 'DRY RUN'} — ${term.academicYear} ${term.term}`);
    console.log('─'.repeat(78));
    console.log(`PENDING rows scanned: ${rows.length}`);
    console.log(`Rows that should not apply: ${removable.length}`);
    if (removable.length === 0) {
      console.log('  nothing to remove');
    } else {
      for (const [code, v] of Object.entries(byRequirement).sort(
        (a, b) => b[1].count - a[1].count
      )) {
        console.log(
          `  ${code.padEnd(30)} owner=${v.owner.padEnd(6)} ${v.reason.padEnd(24)} count=${String(v.count).padStart(4)}  e.g. ${v.sample.join(', ')}`
        );
      }
    }
    if (!apply && removable.length > 0) {
      console.log('\nNo rows were deleted (dry run). Re-run with --apply to delete.');
    }
    if (apply) {
      console.log(`\nDeleted ${deleted} PENDING row(s).`);
    }
  }
}

main()
  .catch((err) => {
    console.error('Cleanup failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

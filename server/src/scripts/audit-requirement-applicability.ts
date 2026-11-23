/**
 * Read-only applicability audit for requirement assignment.
 *
 * Answers the Phase 0 questions from the consultation plan:
 *   - Which requirement definitions exist, with what targets?
 *   - How many StudentRequirement rows per term and status?
 *   - How many PENDING rows belong to students who are NOT active members of
 *     the requirement's owning organization? (The membership-scope question.)
 *   - How many PENDING rows sit on students outside the definition's target
 *     course (course-scope drift)?
 *   - Which students have no requirement rows at all for the active term?
 *   - Membership coverage: org members vs students in the org's target course.
 *
 * This script performs SELECTs only. It never writes, deletes, or updates.
 *
 * Run from the repo root:
 *   npx dotenv -e .env -- npx tsx server/src/scripts/audit-requirement-applicability.ts
 *   ... -- --json     # machine-readable output
 */
import { prisma } from '../lib/prisma.js';

const SEEDED_ORG_CLEARANCE: Record<string, string> = {
  req_ssg: 'SSG',
  req_padc: 'PADC',
  req_joes: 'OM',
  req_jfms: 'FM',
  req_ymo: 'BEED',
  req_oeas: 'BSOA',
};

type StatusCounts = Record<string, number>;

function bump(counts: StatusCounts, key: string) {
  counts[key] = (counts[key] ?? 0) + 1;
}

async function main() {
  const asJson = process.argv.includes('--json');

  const [terms, definitions, orgs, students] = await Promise.all([
    prisma.academicTerm.findMany({ orderBy: [{ academicYear: 'desc' }, { term: 'asc' }] }),
    prisma.requirementDefinition.findMany({
      include: { org: { select: { id: true, orgCode: true, orgName: true, targetCourse: true } } },
      orderBy: [{ orderIndex: 'asc' }, { code: 'asc' }],
    }),
    prisma.organization.findMany({
      select: { id: true, orgCode: true, orgName: true, targetCourse: true, status: true },
      orderBy: { orgCode: 'asc' },
    }),
    prisma.user.findMany({
      where: { role: 'STUDENT' },
      select: {
        id: true,
        loginId: true,
        profile: { select: { schoolId: true, course: true, yearLevel: true, section: true } },
        memberships: { select: { orgId: true, status: true } },
      },
    }),
  ]);

  const activeTerm = terms.find((t) => t.isActive) ?? null;
  const requirementRows = await prisma.studentRequirement.findMany({
    select: {
      id: true,
      studentId: true,
      requirementId: true,
      termId: true,
      status: true,
      student: {
        select: {
          loginId: true,
          profile: { select: { schoolId: true, course: true } },
          memberships: { select: { orgId: true, status: true } },
        },
      },
    },
  });

  const studentById = new Map(students.map((s) => [s.id, s]));
  const defById = new Map(definitions.map((d) => [d.id, d]));
  const orgById = new Map(orgs.map((o) => [o.id, o]));
  const activeMembershipKey = new Set<string>();
  for (const s of students) {
    for (const m of s.memberships) {
      if (m.status === 'ACTIVE') activeMembershipKey.add(`${s.id}:${m.orgId}`);
    }
  }

  // ── 1. Status matrix per term ────────────────────────────────────────────
  const termStatus: Record<string, StatusCounts> = {};
  for (const term of terms) termStatus[term.id] = {};
  const rowsByTermDef: Record<string, Record<string, StatusCounts>> = {};
  for (const row of requirementRows) {
    termStatus[row.termId] ??= {};
    bump(termStatus[row.termId], row.status);
    rowsByTermDef[row.termId] ??= {};
    rowsByTermDef[row.termId][row.requirementId] ??= {};
    bump(rowsByTermDef[row.termId][row.requirementId], row.status);
  }

  const termsReport = terms.map((t) => ({
    id: t.id,
    label: `${t.academicYear} ${t.term}`,
    isActive: t.isActive,
    totalRows: Object.values(termStatus[t.id] ?? {}).reduce((a, b) => a + b, 0),
    byStatus: termStatus[t.id] ?? {},
    distinctStudents: new Set(requirementRows.filter((r) => r.termId === t.id).map((r) => r.studentId)).size,
  }));

  // ── 2. Definitions and scope hints ───────────────────────────────────────
  const definitionsReport = definitions.map((d) => {
    const assigned = requirementRows.filter((r) => r.requirementId === d.id);
    return {
      id: d.id,
      code: d.code,
      name: d.name,
      category: d.category,
      orgId: d.orgId,
      orgCode: d.org?.orgCode ?? null,
      targetCourse: d.targetCourse,
      targetStatus: d.targetStatus,
      isMandatory: d.isMandatory,
      seededOrgCandidate: SEEDED_ORG_CLEARANCE[d.code] ?? null,
      assignmentRows: assigned.length,
      activeTermRows: activeTerm ? assigned.filter((r) => r.termId === activeTerm.id).length : 0,
      byStatus: assigned.reduce<StatusCounts>((acc, r) => {
        bump(acc, r.status);
        return acc;
      }, {}),
    };
  });

  // ── 3. Membership-scope violations (PENDING only) ────────────────────────
  type ScopeRow = {
    requirementCode: string;
    requirementName: string;
    owner: string;
    termId: string;
    studentId: string;
    loginId: string;
    schoolId: string | null;
    course: string | null;
    reason: 'NOT_A_MEMBER' | 'OUTSIDE_TARGET_COURSE';
  };
  const scopeViolations: ScopeRow[] = [];
  for (const row of requirementRows) {
    if (row.status !== 'PENDING') continue;
    const def = defById.get(row.requirementId);
    if (!def) continue;
    const student = studentById.get(row.studentId);
    if (!student) continue;

    // 3a. Definition owned by an org, or a seeded clearance that is expected to
    // become org-owned (mapping not yet applied in the DB).
    const ownerCode = def.orgId
      ? orgById.get(def.orgId)?.orgCode ?? null
      : SEEDED_ORG_CLEARANCE[def.code] ?? null;
    // SSG is campus-wide per the 2026-11-23 decision, so its definitions stay
    // applicable to every student regardless of membership.
    if (ownerCode && ownerCode !== 'SSG') {
      const orgId = def.orgId ?? orgs.find((o) => o.orgCode.toUpperCase() === ownerCode.toUpperCase())?.id ?? null;
      const isMember = orgId ? activeMembershipKey.has(`${row.studentId}:${orgId}`) : false;
      if (!isMember) {
        scopeViolations.push({
          requirementCode: def.code,
          requirementName: def.name,
          owner: ownerCode,
          termId: row.termId,
          studentId: row.studentId,
          loginId: student.loginId,
          schoolId: student.profile?.schoolId ?? null,
          course: student.profile?.course ?? null,
          reason: 'NOT_A_MEMBER',
        });
      }
    } else if (def.targetCourse && student.profile?.course !== def.targetCourse) {
      // 3b. Global course-scoped requirement sitting on the wrong course.
      scopeViolations.push({
        requirementCode: def.code,
        requirementName: def.name,
        owner: 'GLOBAL',
        termId: row.termId,
        studentId: row.studentId,
        loginId: student.loginId,
        schoolId: student.profile?.schoolId ?? null,
        course: student.profile?.course ?? null,
        reason: 'OUTSIDE_TARGET_COURSE',
      });
    }
  }

  const byDefScope = scopeViolations.reduce<Record<string, { owner: string; reason: string; count: number; sample: string[] }>>(
    (acc, v) => {
      acc[v.requirementCode] ??= { owner: v.owner, reason: v.reason, count: 0, sample: [] };
      acc[v.requirementCode].count += 1;
      if (acc[v.requirementCode].sample.length < 5) {
        acc[v.requirementCode].sample.push(`${v.schoolId ?? v.loginId} (${v.course ?? 'no course'})`);
      }
      return acc;
    },
    {}
  );

  // ── 4. Membership coverage per org ───────────────────────────────────────
  const membershipReport = orgs.map((org) => {
    const members = students.filter((s) => s.memberships.some((m) => m.orgId === org.id && m.status === 'ACTIVE'));
    const courseStudents = org.targetCourse
      ? students.filter((s) => s.profile?.course === org.targetCourse)
      : [];
    const nonMemberCourseStudents = org.targetCourse
      ? courseStudents.filter((s) => !s.memberships.some((m) => m.orgId === org.id && m.status === 'ACTIVE'))
      : [];
    const pendingRows = requirementRows.filter(
      (r) => r.status === 'PENDING' && orgById.get(defById.get(r.requirementId)?.orgId ?? '')?.id === org.id
    );
    return {
      orgCode: org.orgCode,
      orgName: org.orgName,
      status: org.status,
      targetCourse: org.targetCourse,
      activeMembers: members.length,
      courseStudents: courseStudents.length,
      courseStudentsNotMember: nonMemberCourseStudents.length,
      pendingRowsOnOwnedDefs: pendingRows.length,
      sampleNonMembers: nonMemberCourseStudents.slice(0, 5).map((s) => s.profile?.schoolId ?? s.loginId),
    };
  });

  // ── 5. Students with no rows in the active term ──────────────────────────
  const activeTermStudentIds = new Set(
    activeTerm ? requirementRows.filter((r) => r.termId === activeTerm.id).map((r) => r.studentId) : []
  );
  const missingRows = activeTerm
    ? students
        .filter((s) => !activeTermStudentIds.has(s.id))
        .map((s) => ({
          loginId: s.loginId,
          schoolId: s.profile?.schoolId ?? null,
          course: s.profile?.course ?? null,
        }))
    : [];

  // ── 6. Term coverage of rows ─────────────────────────────────────────────
  const rowsWithoutTerm = requirementRows.filter((r) => !terms.some((t) => t.id === r.termId)).length;

  const report = {
    generatedAt: new Date().toISOString(),
    activeTerm: activeTerm ? { id: activeTerm.id, label: `${activeTerm.academicYear} ${activeTerm.term}` } : null,
    totals: {
      students: students.length,
      organizations: orgs.length,
      requirementDefinitions: definitions.length,
      requirementRows: requirementRows.length,
      rowsPointingAtMissingTerm: rowsWithoutTerm,
      scopeViolationRows: scopeViolations.length,
    },
    terms: termsReport,
    membershipCoverage: membershipReport,
    scopeViolationsByDefinition: byDefScope,
    studentsMissingActiveTermRows: {
      count: missingRows.length,
      sample: missingRows.slice(0, 20),
    },
    definitions: definitionsReport,
  };

  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const line = '─'.repeat(78);
  console.log(`\nApplicability audit — ${report.generatedAt}`);
  console.log(`Active term: ${report.activeTerm?.label ?? 'NONE'}`);
  console.log(line);
  console.log(
    `Students ${report.totals.students} | Orgs ${report.totals.organizations} | Defs ${report.totals.requirementDefinitions} | Rows ${report.totals.requirementRows}`
  );
  console.log(`PENDING rows outside membership/course scope: ${scopeViolations.length}`);

  console.log(`\nTerms`);
  for (const t of termsReport) {
    const statuses = Object.entries(t.byStatus)
      .map(([k, v]) => `${k}=${v}`)
      .join(' ');
    console.log(`  ${t.isActive ? '*' : ' '} ${t.label.padEnd(22)} rows=${String(t.totalRows).padStart(5)} students=${String(t.distinctStudents).padStart(4)} ${statuses}`);
  }

  console.log(`\nScope violations by definition (PENDING only)`);
  if (Object.keys(byDefScope).length === 0) {
    console.log('  none');
  } else {
    for (const [code, v] of Object.entries(byDefScope).sort((a, b) => b[1].count - a[1].count)) {
      console.log(`  ${code.padEnd(22)} ${v.reason.padEnd(20)} owner=${v.owner.padEnd(6)} count=${String(v.count).padStart(5)}  e.g. ${v.sample.join(', ')}`);
    }
  }

  console.log(`\nMembership coverage`);
  for (const m of membershipReport) {
    console.log(
      `  ${m.orgCode.padEnd(6)} target=${String(m.targetCourse ?? '-').padEnd(8)} members=${String(m.activeMembers).padStart(4)} courseStudents=${String(m.courseStudents).padStart(4)} notMember=${String(m.courseStudentsNotMember).padStart(4)} pendingOnOwnedDefs=${m.pendingRowsOnOwnedDefs}`
    );
  }

  console.log(`\nStudents with no requirement rows in the active term: ${missingRows.length}`);
  for (const s of missingRows.slice(0, 10)) {
    console.log(`  ${s.schoolId ?? s.loginId} (${s.course ?? 'no course'})`);
  }

  console.log(`\nDefinitions`);
  for (const d of definitionsReport) {
    const statuses = Object.entries(d.byStatus)
      .map(([k, v]) => `${k}=${v}`)
      .join(' ');
    const scope = d.orgId ? `org:${d.orgCode}` : d.targetCourse ? `course:${d.targetCourse}` : 'global';
    console.log(
      `  ${d.code.padEnd(24)} ${scope.padEnd(12)} activeRows=${String(d.activeTermRows).padStart(4)} ${statuses}${d.seededOrgCandidate ? `  → candidate org ${d.seededOrgCandidate}` : ''}`
    );
  }
  console.log('');
}

main()
  .catch((err) => {
    console.error('Audit failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

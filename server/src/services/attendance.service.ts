import { prisma } from '../lib/prisma.js';
import { AttendanceStatus, UserRole, OrgStatus, CalendarEventType } from '@prisma/client';

export interface StudentAttendanceComplianceRow {
  studentId: string;
  schoolId: string;
  name: string;
  course: string | null;
  yearLevel: string | null;
  section: string | null;
  eventsHeld: number;
  attendedCount: number;
  excusedCount: number;
  absentCount: number;
  complianceRate: number;
}

export interface OrgAttendanceComplianceRow {
  orgId: string;
  orgCode: string;
  orgName: string;
  category: string;
  memberCount: number;
  eventsHeld: number;
  attendedSlots: number;
  possibleSlots: number;
  complianceRate: number;
}

export interface AttendanceComplianceResult {
  activeTerm: { id: string; label: string } | null;
  students: StudentAttendanceComplianceRow[];
  organizations: OrgAttendanceComplianceRow[];
}

function pct(numerator: number, denominator: number): number {
  return denominator > 0 ? Math.round((numerator / denominator) * 100) : 0;
}

/**
 * Attendance compliance for the active (or given) term.
 *
 * Per student: share of campus-wide events (MANDATORY + ADMINISTRATIVE)
 * attended (PRESENT or LATE count as attended; EXCUSED/ABSENT do not).
 *
 * Per organization: how many of the org's members attended its own
 * ORGANIZATION events: attendedSlots / (memberCount x eventsHeld).
 */
export async function computeAttendanceCompliance(
  termId?: string
): Promise<AttendanceComplianceResult> {
  const activeTerm = termId
    ? await prisma.academicTerm.findUnique({ where: { id: termId } })
    : await prisma.academicTerm.findFirst({ where: { isActive: true } });

  const termFilter = activeTerm ? { termId: activeTerm.id } : undefined;

  const campusEvents = termFilter
    ? await prisma.calendarEvent.findMany({
        where: { ...termFilter, type: { in: [CalendarEventType.MANDATORY, CalendarEventType.ADMINISTRATIVE] } },
        select: { id: true },
      })
    : [];

  const campusEventIds = campusEvents.map((e) => e.id);

  const students = await prisma.user.findMany({
    where: { role: UserRole.STUDENT },
    include: {
      profile: true,
      attendances: campusEventIds.length
        ? { where: { eventId: { in: campusEventIds } } }
        : { where: { id: '__none__' } },
    },
    orderBy: [{ profile: { lastName: 'asc' } }, { loginId: 'asc' }],
  });

  const studentRows: StudentAttendanceComplianceRow[] = students.map((st) => {
    const attendedCount = st.attendances.filter(
      (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE
    ).length;
    const excusedCount = st.attendances.filter((a) => a.status === AttendanceStatus.EXCUSED).length;
    const absentCount = st.attendances.filter((a) => a.status === AttendanceStatus.ABSENT).length;
    return {
      studentId: st.id,
      schoolId: st.profile?.schoolId || st.loginId,
      name: `${st.profile?.firstName || ''} ${st.profile?.lastName || ''}`.trim() || st.loginId,
      course: st.profile?.course ?? null,
      yearLevel: st.profile?.yearLevel ?? null,
      section: st.profile?.section ?? null,
      eventsHeld: campusEventIds.length,
      attendedCount,
      excusedCount,
      absentCount,
      complianceRate: pct(attendedCount, campusEventIds.length),
    };
  });

  const orgEvents = termFilter
    ? await prisma.calendarEvent.findMany({
        where: { ...termFilter, type: CalendarEventType.ORGANIZATION, orgId: { not: null } },
        select: { id: true, orgId: true },
      })
    : [];

  const orgEventCount: Record<string, number> = {};
  for (const e of orgEvents) {
    if (!e.orgId) continue;
    orgEventCount[e.orgId] = (orgEventCount[e.orgId] ?? 0) + 1;
  }

  const orgEventIds = orgEvents.map((e) => e.id);
  const attendedByOrg: Record<string, number> = {};
  if (orgEventIds.length) {
    const presentRecords = await prisma.eventAttendance.findMany({
      where: {
        eventId: { in: orgEventIds },
        status: { in: [AttendanceStatus.PRESENT, AttendanceStatus.LATE] },
      },
      select: { event: { select: { orgId: true } } },
    });
    for (const r of presentRecords) {
      if (!r.event.orgId) continue;
      attendedByOrg[r.event.orgId] = (attendedByOrg[r.event.orgId] ?? 0) + 1;
    }
  }

  const orgs = await prisma.organization.findMany({
    where: { status: OrgStatus.ACTIVE },
    include: { _count: { select: { memberships: true } } },
    orderBy: { orgName: 'asc' },
  });

  const organizations: OrgAttendanceComplianceRow[] = orgs.map((org) => {
    const eventsHeld = orgEventCount[org.id] ?? 0;
    const memberCount = org._count.memberships;
    const possibleSlots = memberCount * eventsHeld;
    const attendedSlots = attendedByOrg[org.id] ?? 0;
    return {
      orgId: org.id,
      orgCode: org.orgCode,
      orgName: org.orgName,
      category: org.category,
      memberCount,
      eventsHeld,
      attendedSlots,
      possibleSlots,
      complianceRate: pct(attendedSlots, possibleSlots),
    };
  });

  return {
    activeTerm: activeTerm
      ? { id: activeTerm.id, label: `${activeTerm.academicYear} ${activeTerm.term.replace(/_/g, ' ')}` }
      : null,
    students: studentRows,
    organizations,
  };
}

export interface AttendanceCompliance {
  studentId: string;
  totalEvents: number;
  attendedEvents: number;
  missedEvents: number;
  complianceRate: number;
  orgBreakdown: Array<{
    orgId: string;
    orgCode: string;
    orgName: string;
    totalEvents: number;
    attendedEvents: number;
    complianceRate: number;
  }>;
  mandatoryEvents: {
    total: number;
    attended: number;
    complianceRate: number;
  };
}

/**
 * Per-student attendance compliance for the active (or given) term.
 *
 * Same metric as the aggregate `computeAttendanceCompliance` so both the
 * calendar and reports views tell one story: `PRESENT` or `LATE` count as
 * attended; `EXCUSED`/`ABSENT` do not; scope is the active term by default.
 * Eligible events are campus-wide (MANDATORY + ADMINISTRATIVE) plus the
 * events of the student's active organizations.
 */
export async function computeStudentAttendanceCompliance(
  studentId: string,
  termId?: string
): Promise<AttendanceCompliance> {
  const activeTerm = termId
    ? await prisma.academicTerm.findUnique({ where: { id: termId } })
    : await prisma.academicTerm.findFirst({ where: { isActive: true } });

  const termFilter = activeTerm ? { termId: activeTerm.id } : undefined;

  const memberships = await prisma.orgMembership.findMany({
    where: { userId: studentId, status: 'ACTIVE' },
    select: { orgId: true },
  });
  const orgIds = memberships.map((m) => m.orgId);

  const events = await prisma.calendarEvent.findMany({
    where: {
      ...(termFilter ?? {}),
      OR: [
        { type: CalendarEventType.MANDATORY },
        { type: CalendarEventType.ADMINISTRATIVE },
        { orgId: { in: orgIds } },
      ],
    },
    select: { id: true, type: true, orgId: true, organization: { select: { orgCode: true, orgName: true } } },
  });

  const attendance = await prisma.eventAttendance.findMany({
    where: { studentId },
    select: { eventId: true, status: true },
  });
  const attendanceMap = new Map(attendance.map((a) => [a.eventId, a.status]));

  const totalEvents = events.length;
  const attendedEvents = events.filter(
    (e) => attendanceMap.get(e.id) === AttendanceStatus.PRESENT || attendanceMap.get(e.id) === AttendanceStatus.LATE
  ).length;
  const missedEvents = totalEvents - attendedEvents;
  const complianceRate = pct(attendedEvents, totalEvents);

  const mandatoryEvents = events.filter(
    (e) => e.type === CalendarEventType.MANDATORY || e.type === CalendarEventType.ADMINISTRATIVE
  );
  const attendedMandatory = mandatoryEvents.filter(
    (e) => attendanceMap.get(e.id) === AttendanceStatus.PRESENT || attendanceMap.get(e.id) === AttendanceStatus.LATE
  ).length;

  const orgBreakdown = [];
  for (const orgId of orgIds) {
    const orgEvents = events.filter((e) => e.orgId === orgId);
    if (orgEvents.length === 0) continue;
    const orgAttendance = orgEvents.filter(
      (e) => attendanceMap.get(e.id) === AttendanceStatus.PRESENT || attendanceMap.get(e.id) === AttendanceStatus.LATE
    ).length;
    const org = orgEvents[0].organization;
    orgBreakdown.push({
      orgId,
      orgCode: org?.orgCode || 'UNKNOWN',
      orgName: org?.orgName || 'Unknown Organization',
      totalEvents: orgEvents.length,
      attendedEvents: orgAttendance,
      complianceRate: pct(orgAttendance, orgEvents.length),
    });
  }

  return {
    studentId,
    totalEvents,
    attendedEvents,
    missedEvents,
    complianceRate,
    orgBreakdown,
    mandatoryEvents: {
      total: mandatoryEvents.length,
      attended: attendedMandatory,
      complianceRate: pct(attendedMandatory, mandatoryEvents.length),
    },
  };
}

/**
 * Batch version of `computeStudentAttendanceCompliance` for the reports route.
 */
export async function computeStudentAttendanceComplianceBatch(
  studentIds: string[],
  termId?: string
): Promise<AttendanceCompliance[]> {
  const results: AttendanceCompliance[] = [];
  for (const studentId of studentIds) {
    results.push(await computeStudentAttendanceCompliance(studentId, termId));
  }
  return results;
}
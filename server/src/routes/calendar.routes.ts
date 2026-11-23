import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import ExcelJS from 'exceljs';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, CalendarEventType, AttendanceStatus, NotificationType, Prisma } from '@prisma/client';
import { computeAttendanceCompliance, type AttendanceComplianceResult } from '../services/attendance.service.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { notifyStudents } from '../services/notification.service.js';

export const calendarRouter = Router();

// GET /api/v1/calendar/attendance/compliance - term-scoped attendance
// compliance per student (campus-wide events) and per organization (own events).
// Admins see the full breakdown; organizations only see their own org row.
calendarRouter.get(
  '/attendance/compliance',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const termId = req.query.termId ? String(req.query.termId) : undefined;
      const result: AttendanceComplianceResult = await computeAttendanceCompliance(termId);

      if (req.user?.role === UserRole.ORGANIZATION) {
        const org = await resolveOwnOrg(req.user.userId);
        result.students = [];
        result.organizations = result.organizations.filter((o) => o.orgId === org?.id);
      }

      res.json(result);
    } catch (error) {
      console.error('Fetch attendance compliance error:', error);
      res.status(500).json({ error: 'Failed to fetch attendance compliance' });
    }
  }
);

// ---------------------------------------------------------------------------
// Attendance import — multer + parsers
// ---------------------------------------------------------------------------

const attendanceUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase();
    if (name.endsWith('.xls')) {
      cb(new Error('.xls files are not supported. Convert to .xlsx or upload a .csv file.'));
      return;
    }
    if (!/\.(csv|txt|xlsx)$/i.test(name)) {
      cb(new Error('Unsupported file type. Upload a .csv or .xlsx file.'));
      return;
    }
    cb(null, true);
  },
});

function handleAttendanceUploadError(
  err: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void {
  const message = err instanceof Error ? err.message : 'File upload failed';
  res.status(400).json({ error: message });
}

/** Parse a plain CSV/TXT buffer into header-keyed row objects. */
function parseCsvBuffer(buffer: Buffer): Record<string, string>[] {
  const text = buffer.toString('utf-8').replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  const lines: string[] = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const n = text[i + 1];
    if (c === '"' && inQ && n === '"') { cur += '"'; i++; }
    else if (c === '"') { inQ = !inQ; }
    else if ((c === '\r' || c === '\n') && !inQ) {
      if (cur.trim()) lines.push(cur);
      cur = '';
      if (c === '\r' && n === '\n') i++;
    } else { cur += c; }
  }
  if (cur.trim()) lines.push(cur);
  if (lines.length === 0) return [];

  const split = (line: string): string[] => {
    const fields: string[] = [];
    let f = '';
    let inside = false;
    for (const c of line) {
      if (c === '"') { inside = !inside; }
      else if (c === ',' && !inside) { fields.push(f.trim()); f = ''; }
      else { f += c; }
    }
    fields.push(f.trim());
    return fields;
  };

  const headers = split(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = split(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = vals[i] ?? ''; });
    return row;
  }).filter((r) => Object.values(r).some((v) => v !== ''));
}

/** Parse an XLSX buffer into header-keyed row objects (first sheet). */
async function parseXlsxBuffer(buffer: Buffer): Promise<Record<string, string>[]> {
  const wb = new ExcelJS.Workbook();
  type LoadInput = Parameters<typeof wb.xlsx.load>[0];
  await wb.xlsx.load(buffer as unknown as LoadInput);
  const ws = wb.worksheets[0];
  if (!ws) return [];

  const rows: Record<string, string>[] = [];
  let headers: string[] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNum) => {
    const vals = (row.values as Array<unknown>)
      .slice(1)
      .map((v) => String(v === null || v === undefined ? '' : v).trim());
    if (rowNum === 1) { headers = vals; return; }
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
    if (Object.values(obj).some((v) => v !== '')) rows.push(obj);
  });
  return rows;
}

/**
 * Normalise a raw status string to AttendanceStatus.
 * Accepts case-insensitive variants: "present", "P", "late", "L",
 * "excused", "E", "absent", "A". Defaults to PRESENT when blank/unknown.
 */
function parseAttendanceStatus(raw: string | undefined): AttendanceStatus {
  const v = (raw ?? '').trim().toUpperCase();
  if (v === 'LATE' || v === 'L') return AttendanceStatus.LATE;
  if (v === 'EXCUSED' || v === 'E') return AttendanceStatus.EXCUSED;
  if (v === 'ABSENT' || v === 'A') return AttendanceStatus.ABSENT;
  return AttendanceStatus.PRESENT; // default / "PRESENT" / "P" / ""
}

/** Case-insensitive header lookup across possible column name variants. */
function findColumn(row: Record<string, string>, ...candidates: string[]): string | undefined {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const match = keys.find((k) => k.trim().toLowerCase() === candidate.toLowerCase());
    if (match !== undefined) return row[match];
  }
  return undefined;
}

const EVENT_TYPES = new Set<string>(Object.values(CalendarEventType));

const DEFAULT_COLORS: Record<CalendarEventType, string> = {
  MANDATORY: 'blue',
  ORGANIZATION: 'purple',
  ADMINISTRATIVE: 'red',
};

const CAMPUS_WIDE_TYPES = [CalendarEventType.MANDATORY, CalendarEventType.ADMINISTRATIVE];

function isValidType(value: unknown): value is CalendarEventType {
  return typeof value === 'string' && EVENT_TYPES.has(value);
}

function parseDate(value: unknown): Date | null {
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function isPastDate(parsedDate: Date): boolean {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const utcTodayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const minValidTime = Math.min(todayStart.getTime(), utcTodayStart.getTime());
  return parsedDate.getTime() < minValidTime;
}

async function resolveOwnOrg(userId: string) {
  return prisma.organization.findUnique({ where: { userId } });
}

async function canManageEvent(
  role: UserRole,
  userId: string,
  event: { orgId: string | null }
): Promise<boolean> {
  if (role === UserRole.ADMIN) return true;
  if (role === UserRole.ORGANIZATION) {
    const org = await resolveOwnOrg(userId);
    return org !== null && event.orgId === org.id;
  }
  return false;
}

// GET /api/v1/calendar - List events filtered by role, month/year, and type
calendarRouter.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const { year, month, type } = req.query;

    if (type !== undefined && !isValidType(type)) {
      res.status(400).json({ error: 'Invalid event type' });
      return;
    }

    const where: Prisma.CalendarEventWhereInput = {};
    if (type !== undefined) where.type = type as CalendarEventType;

    const nYear = year !== undefined ? Number(year) : undefined;
    const nMonth = month !== undefined ? Number(month) : undefined;

    if (nYear !== undefined && !Number.isInteger(nYear)) {
      res.status(400).json({ error: 'Invalid year filter' });
      return;
    }
    if (nMonth !== undefined && (!Number.isInteger(nMonth) || nMonth < 1 || nMonth > 12)) {
      res.status(400).json({ error: 'Month filter must be an integer between 1 and 12' });
      return;
    }
    if (month !== undefined && year === undefined) {
      res.status(400).json({ error: 'Month filter requires a year filter' });
      return;
    }

    if (nYear !== undefined && nMonth !== undefined) {
      where.date = {
        gte: new Date(Date.UTC(nYear, nMonth - 1, 1)),
        lt: new Date(Date.UTC(nYear, nMonth, 1)),
      };
    } else if (nYear !== undefined) {
      where.date = {
        gte: new Date(Date.UTC(nYear, 0, 1)),
        lt: new Date(Date.UTC(nYear + 1, 0, 1)),
      };
    }

    // Role-based visibility
    if (req.user?.role === UserRole.ADMIN || req.user?.role === UserRole.SUPERADMIN) {
      // admins see everything
    } else if (req.user?.role === UserRole.ORGANIZATION) {
      const org = await resolveOwnOrg(req.user.userId);
      where.OR = org
        ? [{ type: { in: CAMPUS_WIDE_TYPES } }, { orgId: org.id }]
        : [{ type: { in: CAMPUS_WIDE_TYPES } }];
    } else {
      // Students see campus-wide events, events for organizations they belong to,
      // and events from accredited clubs targeted to their specific academic program (e.g. PADC/PANSIT -> BSIT).
      const [memberships, studentProfile] = await Promise.all([
        prisma.orgMembership.findMany({
          where: { userId: req.user?.userId, status: 'ACTIVE' },
          select: { orgId: true },
        }),
        prisma.profile.findUnique({
          where: { userId: req.user?.userId },
          select: { course: true },
        }),
      ]);

      const memberOrgIds = memberships.map((m) => m.orgId).filter((id): id is string => Boolean(id));

      const courseOrgs = studentProfile?.course
        ? await prisma.organization.findMany({
            where: { targetCourse: studentProfile.course },
            select: { id: true },
          })
        : [];
      const courseOrgIds = courseOrgs.map((o) => o.id);
      const combinedOrgIds = Array.from(new Set([...memberOrgIds, ...courseOrgIds]));

      where.OR = combinedOrgIds.length > 0
        ? [
            { type: { in: CAMPUS_WIDE_TYPES } },
            { type: CalendarEventType.ORGANIZATION, orgId: { in: combinedOrgIds } },
          ]
        : [{ type: { in: CAMPUS_WIDE_TYPES } }];

      where.AND = [
        {
          OR: studentProfile?.course
            ? [{ targetCourse: null }, { targetCourse: studentProfile.course }]
            : [{ targetCourse: null }],
        },
      ];
    }

    const events = await prisma.calendarEvent.findMany({
      where,
      include: {
        requirement: {
          select: { id: true, code: true, name: true },
        },
        organization: {
          select: { id: true, orgCode: true, orgName: true, targetCourse: true },
        },
      },
      orderBy: { date: 'asc' },
    });
    res.json(events);
  } catch (error) {
    console.error('Fetch calendar events error:', error);
    res.status(500).json({ error: 'Failed to retrieve calendar events' });
  }
});

// POST /api/v1/calendar/events - Create a calendar event
calendarRouter.post(
  '/events',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const { title, time, location, date, type, color, orgId, termId, requirementId, targetCourse } = req.body;

      if (!title || !time || !location || date === undefined) {
        res.status(400).json({ error: 'title, time, location, and date are required' });
        return;
      }
      const parsedDate = parseDate(date);
      if (!parsedDate) {
        res.status(400).json({ error: 'Invalid date' });
        return;
      }
      if (isPastDate(parsedDate)) {
        res.status(400).json({ error: 'Event date cannot be in the past' });
        return;
      }
      if (!isValidType(type)) {
        res.status(400).json({ error: 'Invalid event type' });
        return;
      }

      let resolvedType: CalendarEventType = type;
      let resolvedOrgId: string | null = null;

      if (req.user?.role === UserRole.ORGANIZATION) {
        const org = await resolveOwnOrg(req.user.userId);
        if (!org) {
          res.status(403).json({ error: 'Organization account is not linked to an organization' });
          return;
        }
        if (orgId !== undefined && orgId !== org.id) {
          res.status(403).json({ error: 'Organizations can only create events for their own organization' });
          return;
        }
        resolvedType = CalendarEventType.ORGANIZATION;
        resolvedOrgId = org.id;
      } else if (resolvedType === CalendarEventType.ORGANIZATION) {
        if (!orgId) {
          res.status(400).json({ error: 'orgId is required for organization events' });
          return;
        }
        const org = await prisma.organization.findUnique({ where: { id: String(orgId) } });
        if (!org) {
          res.status(404).json({ error: 'Organization not found' });
          return;
        }
        resolvedOrgId = org.id;
      } else if (orgId !== undefined) {
        resolvedOrgId = String(orgId);
      }

      let resolvedTermId: string | null = null;
      if (termId !== undefined) {
        const term = await prisma.academicTerm.findUnique({ where: { id: String(termId) } });
        if (!term) {
          res.status(400).json({ error: 'Invalid termId' });
          return;
        }
        resolvedTermId = term.id;
      } else {
        const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
        resolvedTermId = activeTerm?.id ?? null;
      }

      let resolvedRequirementId: string | null = null;
      if (requirementId) {
        const reqDef = await prisma.requirementDefinition.findUnique({
          where: { id: String(requirementId) },
        });
        if (!reqDef) {
          res.status(400).json({ error: 'Invalid requirementId' });
          return;
        }
        resolvedRequirementId = reqDef.id;
      }

      const created = await prisma.calendarEvent.create({
        data: {
          title: String(title),
          time: String(time),
          location: String(location),
          date: parsedDate,
          type: resolvedType,
          color: color ? String(color) : DEFAULT_COLORS[resolvedType],
          orgId: resolvedOrgId,
          termId: resolvedTermId,
          requirementId: resolvedRequirementId,
          targetCourse: targetCourse ? String(targetCourse) : null,
        },
        include: {
          requirement: {
            select: { id: true, code: true, name: true },
          },
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'EVENT_CREATE',
          targetEntity: 'CalendarEvent',
          targetId: created.id,
          payloadDelta: {
            title: created.title,
            type: created.type,
            date: created.date.toISOString(),
            orgId: created.orgId,
            targetCourse: created.targetCourse,
          },
        },
      });

      await notifyStudents(
        {
          type: NotificationType.EVENT,
          title: 'New Calendar Event',
          message: `${created.title} — ${created.date.toISOString().slice(0, 10)} at ${created.time}, ${created.location}.`,
          link: '/student/calendar',
        },
        { course: created.targetCourse }
      );

      res.status(201).json(created);
    } catch (error) {
      console.error('Create calendar event error:', error);
      res.status(500).json({ error: 'Failed to create calendar event' });
    }
  }
);

// PATCH /api/v1/calendar/events/:id - Update a calendar event
calendarRouter.patch(
  '/events/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const event = await prisma.calendarEvent.findUnique({ where: { id: String(req.params.id) } });
      if (!event) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }

      if (!(await canManageEvent(req.user?.role as UserRole, req.user?.userId as string, event))) {
        res.status(403).json({ error: 'You can only modify events belonging to your organization' });
        return;
      }

      const { title, time, location, date, type, color, orgId, requirementId, targetCourse } = req.body;
      const data: Prisma.CalendarEventUpdateInput = {};

      if (req.user?.role === UserRole.ORGANIZATION) {
        if (orgId !== undefined && orgId !== event.orgId) {
          res.status(403).json({ error: 'Organizations cannot reassign event ownership' });
          return;
        }
        if (type !== undefined && type !== CalendarEventType.ORGANIZATION) {
          res.status(403).json({ error: 'Organizations can only keep ORGANIZATION events' });
          return;
        }
      }

      if (title !== undefined) {
        if (!title) {
          res.status(400).json({ error: 'title cannot be empty' });
          return;
        }
        data.title = String(title);
      }
      if (time !== undefined) {
        if (!time) {
          res.status(400).json({ error: 'time cannot be empty' });
          return;
        }
        data.time = String(time);
      }
      if (location !== undefined) {
        if (!location) {
          res.status(400).json({ error: 'location cannot be empty' });
          return;
        }
        data.location = String(location);
      }
      if (date !== undefined) {
        const parsedDate = parseDate(date);
        if (!parsedDate) {
          res.status(400).json({ error: 'Invalid date' });
          return;
        }
        if (isPastDate(parsedDate)) {
          res.status(400).json({ error: 'Event date cannot be in the past' });
          return;
        }
        data.date = parsedDate;
      }
      if (type !== undefined) {
        if (!isValidType(type)) {
          res.status(400).json({ error: 'Invalid event type' });
          return;
        }
        data.type = type;
      }
      if (color !== undefined) data.color = String(color);
      if (targetCourse !== undefined) data.targetCourse = targetCourse ? String(targetCourse) : null;
      if (orgId !== undefined && req.user?.role === UserRole.ADMIN) {
        const org = await prisma.organization.findUnique({ where: { id: String(orgId) } });
        if (!org) {
          res.status(404).json({ error: 'Organization not found' });
          return;
        }
        data.organization = { connect: { id: org.id } };
      }

      if (requirementId !== undefined) {
        if (!requirementId) {
          data.requirement = { disconnect: true };
        } else {
          const reqDef = await prisma.requirementDefinition.findUnique({
            where: { id: String(requirementId) },
          });
          if (!reqDef) {
            res.status(400).json({ error: 'Invalid requirementId' });
            return;
          }
          data.requirement = { connect: { id: reqDef.id } };
        }
      }

      const updated = await prisma.calendarEvent.update({
        where: { id: event.id },
        data,
        include: {
          requirement: {
            select: { id: true, code: true, name: true },
          },
        },
      });

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'EVENT_UPDATE',
          targetEntity: 'CalendarEvent',
          targetId: updated.id,
          payloadDelta: {
            title: updated.title,
            type: updated.type,
            date: updated.date.toISOString(),
            orgId: updated.orgId,
            targetCourse: updated.targetCourse,
          },
        },
      });

      res.json(updated);
    } catch (error) {
      console.error('Update calendar event error:', error);
      res.status(500).json({ error: 'Failed to update calendar event' });
    }
  }
);

// DELETE /api/v1/calendar/events/:id - Delete a calendar event
calendarRouter.delete(
  '/events/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const event = await prisma.calendarEvent.findUnique({ where: { id: String(req.params.id) } });
      if (!event) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }

      if (!(await canManageEvent(req.user?.role as UserRole, req.user?.userId as string, event))) {
        res.status(403).json({ error: 'You can only delete events belonging to your organization' });
        return;
      }

      const snapshot = {
        title: event.title,
        type: event.type,
        date: event.date.toISOString(),
        orgId: event.orgId,
        targetCourse: event.targetCourse,
      };

      await prisma.$transaction([
        prisma.calendarEvent.delete({ where: { id: event.id } }),
        prisma.auditLog.create({
          data: {
            actorId: req.user?.userId,
            action: 'EVENT_DELETE',
            targetEntity: 'CalendarEvent',
            targetId: event.id,
            payloadDelta: snapshot,
          },
        }),
      ]);

      res.status(204).end();
    } catch (error) {
      console.error('Delete calendar event error:', error);
      res.status(500).json({ error: 'Failed to delete calendar event' });
    }
  }
);

// GET /api/v1/calendar/events/:id/attendance - Get attendee list and stats for an event
calendarRouter.get(
  '/events/:id/attendance',
  authenticateToken,
  async (req: Request, res: Response) => {
    try {
      const eventId = String(req.params.id);
      const event = await prisma.calendarEvent.findUnique({
        where: { id: eventId },
        include: { organization: true },
      });

      if (!event) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }

      const attendances = await prisma.eventAttendance.findMany({
        where: { eventId },
        include: {
          student: {
            include: { profile: true },
          },
        },
        orderBy: { checkInTime: 'desc' },
      });

      const totalAttendees = attendances.length;
      const presentCount = attendances.filter((a) => a.status === AttendanceStatus.PRESENT).length;
      const lateCount = attendances.filter((a) => a.status === AttendanceStatus.LATE).length;
      const excusedCount = attendances.filter((a) => a.status === AttendanceStatus.EXCUSED).length;
      const absentCount = attendances.filter((a) => a.status === AttendanceStatus.ABSENT).length;

      const formatted = attendances.map((a) => ({
        id: a.id,
        status: a.status,
        checkInTime: a.checkInTime.toISOString(),
        remarks: a.remarks,
        student: {
          id: a.student.id,
          loginId: a.student.loginId,
          schoolId: a.student.profile?.schoolId || a.student.loginId,
          name: `${a.student.profile?.firstName || ''} ${a.student.profile?.lastName || ''}`.trim(),
          course: a.student.profile?.course,
          yearLevel: a.student.profile?.yearLevel,
          section: a.student.profile?.section,
        },
      }));

      res.json({
        event: {
          id: event.id,
          title: event.title,
          date: event.date.toISOString(),
          type: event.type,
          organization: event.organization?.orgName || 'Institutional',
        },
        stats: {
          totalAttendees,
          presentCount,
          lateCount,
          excusedCount,
          absentCount,
        },
        attendees: formatted,
      });
    } catch (error) {
      console.error('Fetch event attendance error:', error);
      res.status(500).json({ error: 'Failed to fetch attendance records' });
    }
  }
);

// POST /api/v1/calendar/events/:id/attendance - Record student attendance (Single or Batch)
calendarRouter.post(
  '/events/:id/attendance',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  async (req: Request, res: Response) => {
    try {
      const eventId = String(req.params.id);
      const event = await prisma.calendarEvent.findUnique({ where: { id: eventId } });

      if (!event) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }

      if (!(await canManageEvent(req.user?.role as UserRole, req.user?.userId as string, event))) {
        res.status(403).json({ error: 'You do not have permission to manage attendance for this event' });
        return;
      }

      // Supports either single attendee `{ studentId, status, remarks }` or batch `{ attendees: [...] }`
      const { studentId, status = AttendanceStatus.PRESENT, remarks, attendees } = req.body;

      if (Array.isArray(attendees) && attendees.length > 0) {
        const results = [];
        for (const item of attendees) {
          const sId = item.studentId || item.schoolId;
          if (!sId) continue;

          const student = await prisma.user.findFirst({
            where: { OR: [{ id: sId }, { loginId: sId }], role: UserRole.STUDENT },
          });
          if (!student) continue;

          const attStatus = item.status && Object.values(AttendanceStatus).includes(item.status)
            ? (item.status as AttendanceStatus)
            : AttendanceStatus.PRESENT;

          const upserted = await prisma.eventAttendance.upsert({
            where: {
              eventId_studentId: {
                eventId,
                studentId: student.id,
              },
            },
            create: {
              eventId,
              studentId: student.id,
              status: attStatus,
              remarks: item.remarks || null,
            },
            update: {
              status: attStatus,
              remarks: item.remarks || null,
            },
          });

          if (attStatus === AttendanceStatus.PRESENT) {
            await RuleEngineService.autoClearAttendanceRequirement(eventId, student.id, req.user?.userId);
          }

          results.push(upserted);
        }

        res.status(201).json({
          message: `Successfully processed ${results.length} attendance record(s)`,
          count: results.length,
        });
        return;
      }

      if (!studentId) {
        res.status(400).json({ error: 'studentId is required for single attendance record' });
        return;
      }

      const student = await prisma.user.findFirst({
        where: { OR: [{ id: studentId }, { loginId: studentId }], role: UserRole.STUDENT },
      });

      if (!student) {
        res.status(404).json({ error: 'Student record not found' });
        return;
      }

      const attStatus = status && Object.values(AttendanceStatus).includes(status)
        ? (status as AttendanceStatus)
        : AttendanceStatus.PRESENT;

      const attendance = await prisma.eventAttendance.upsert({
        where: {
          eventId_studentId: {
            eventId,
            studentId: student.id,
          },
        },
        create: {
          eventId,
          studentId: student.id,
          status: attStatus,
          remarks: remarks || null,
        },
        update: {
          status: attStatus,
          remarks: remarks || null,
        },
      });

      if (attStatus === AttendanceStatus.PRESENT) {
        await RuleEngineService.autoClearAttendanceRequirement(eventId, student.id, req.user?.userId);
      }

      res.status(201).json(attendance);
    } catch (error) {
      console.error('Record event attendance error:', error);
      res.status(500).json({ error: 'Failed to record event attendance' });
    }
  }
);

// POST /api/v1/calendar/events/:id/attendance/import
// Accepts a CSV or XLSX file with columns: studentId, [status], [remarks]
// Resolves each schoolId → User.id, upserts EventAttendance, returns summary.
calendarRouter.post(
  '/events/:id/attendance/import',
  authenticateToken,
  requireRoles(UserRole.ADMIN, UserRole.ORGANIZATION),
  attendanceUpload.single('file'),
  handleAttendanceUploadError,
  async (req: Request, res: Response) => {
    try {
      const eventId = String(req.params.id);

      const event = await prisma.calendarEvent.findUnique({
        where: { id: eventId },
        include: { organization: true },
      });

      if (!event) {
        res.status(404).json({ error: 'Event not found' });
        return;
      }

      // Org users may only import for their own org's events
      if (req.user?.role === UserRole.ORGANIZATION) {
        const org = await resolveOwnOrg(req.user.userId);
        if (!org || event.orgId !== org.id) {
          res.status(403).json({ error: 'You can only import attendance for your own organization\'s events' });
          return;
        }
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'A file is required (multipart field "file")' });
        return;
      }

      // Parse file into rows
      let rows: Record<string, string>[];
      const name = file.originalname.toLowerCase();
      if (name.endsWith('.xlsx')) {
        rows = await parseXlsxBuffer(file.buffer);
      } else {
        rows = parseCsvBuffer(file.buffer);
      }

      if (rows.length === 0) {
        res.status(400).json({ error: 'No data rows found in the uploaded file' });
        return;
      }

      let processed = 0;
      const skipped: Array<{ schoolId: string; reason: string }> = [];

      for (const row of rows) {
        // Accept: studentId, schoolId, student_id, school_id
        const rawId = findColumn(row, 'studentId', 'schoolId', 'student_id', 'school_id', 'id');
        if (!rawId || !rawId.trim()) {
          skipped.push({ schoolId: '(blank)', reason: 'Missing studentId column value' });
          continue;
        }

        const schoolId = rawId.trim();

        const student = await prisma.user.findFirst({
          where: {
            OR: [{ id: schoolId }, { loginId: schoolId }],
            role: UserRole.STUDENT,
          },
        });

        if (!student) {
          skipped.push({ schoolId, reason: 'Student not found' });
          continue;
        }

        const rawStatus = findColumn(row, 'status', 'attendance', 'attendance_status');
        const status = parseAttendanceStatus(rawStatus);
        const remarks = findColumn(row, 'remarks', 'notes', 'note') ?? null;

        await prisma.eventAttendance.upsert({
          where: { eventId_studentId: { eventId, studentId: student.id } },
          create: { eventId, studentId: student.id, status, remarks: remarks || null },
          update: { status, remarks: remarks || null },
        });

        if (status === AttendanceStatus.PRESENT) {
          await RuleEngineService.autoClearAttendanceRequirement(eventId, student.id, req.user?.userId);
        }

        processed++;
      }

      await prisma.auditLog.create({
        data: {
          actorId: req.user?.userId,
          action: 'ATTENDANCE_IMPORT',
          targetEntity: 'CalendarEvent',
          targetId: eventId,
          payloadDelta: {
            fileName: file.originalname,
            eventTitle: event.title,
            processed,
            skipped: skipped.length,
          },
        },
      });

      res.status(201).json({
        message: `Processed ${processed} attendance record(s).`,
        processed,
        skipped: skipped.length,
        errors: skipped,
      });
    } catch (error) {
      console.error('Attendance import error:', error);
      res.status(500).json({ error: 'Failed to import attendance records' });
    }
  }
);

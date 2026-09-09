import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, CalendarEventType, AttendanceStatus, Prisma } from '@prisma/client';

export const calendarRouter = Router();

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
    if (req.user?.role === UserRole.ADMIN) {
      // admins see everything
    } else if (req.user?.role === UserRole.ORGANIZATION) {
      const org = await resolveOwnOrg(req.user.userId);
      where.OR = org
        ? [{ type: { in: CAMPUS_WIDE_TYPES } }, { orgId: org.id }]
        : [{ type: { in: CAMPUS_WIDE_TYPES } }];
    } else {
      where.type = { in: CAMPUS_WIDE_TYPES };
    }

    const events = await prisma.calendarEvent.findMany({
      where,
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
      const { title, time, location, date, type, color, orgId, termId } = req.body;

      if (!title || !time || !location || date === undefined) {
        res.status(400).json({ error: 'title, time, location, and date are required' });
        return;
      }
      const parsedDate = parseDate(date);
      if (!parsedDate) {
        res.status(400).json({ error: 'Invalid date' });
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
          },
        },
      });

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

      const { title, time, location, date, type, color, orgId } = req.body;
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
      if (orgId !== undefined && req.user?.role === UserRole.ADMIN) {
        const org = await prisma.organization.findUnique({ where: { id: String(orgId) } });
        if (!org) {
          res.status(404).json({ error: 'Organization not found' });
          return;
        }
        data.organization = { connect: { id: org.id } };
      }

      const updated = await prisma.calendarEvent.update({
        where: { id: event.id },
        data,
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

      res.status(201).json(attendance);
    } catch (error) {
      console.error('Record event attendance error:', error);
      res.status(500).json({ error: 'Failed to record event attendance' });
    }
  }
);
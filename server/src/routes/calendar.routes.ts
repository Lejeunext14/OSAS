import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticateToken } from '../middleware/auth.middleware';

export const calendarRouter = Router();

// GET /api/v1/calendar
calendarRouter.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const events = await prisma.calendarEvent.findMany({
      orderBy: { date: 'asc' },
    });
    res.json(events);
  } catch (error) {
    console.error('Fetch calendar events error:', error);
    res.status(500).json({ error: 'Failed to retrieve calendar events' });
  }
});

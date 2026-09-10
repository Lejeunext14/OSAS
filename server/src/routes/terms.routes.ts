import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware.js';
import { UserRole, SemesterTerm } from '@prisma/client';
import { computeTermDates, generateFullYear } from '../services/termScheduler.service.js';

export const termsRouter = Router();

// GET /api/v1/terms
termsRouter.get('/', authenticateToken, async (req: Request, res: Response) => {
  try {
    const terms = await prisma.academicTerm.findMany({
      orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
    });
    res.json(terms);
  } catch (error) {
    console.error('Fetch terms error:', error);
    res.status(500).json({ error: 'Failed to retrieve academic terms' });
  }
});

/**
 * Accepts `{ academicYear, term, startDate?, endDate? }`. When startDate/endDate
 * are omitted, the default PH calendar schedule is applied for that term.
 */
termsRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { academicYear, term, startDate, endDate } = req.body as {
        academicYear?: string;
        term?: string;
        startDate?: string;
        endDate?: string;
      };
      if (!academicYear || !term || !Object.values(SemesterTerm).includes(term as SemesterTerm)) {
        res.status(400).json({
          error: 'academicYear (e.g. 2026-2027) and term (FIRST_SEMESTER, SECOND_SEMESTER, SUMMER) are required',
        });
        return;
      }

      const existing = await prisma.academicTerm.findUnique({
        where: { academicYear_term: { academicYear, term: term as SemesterTerm } },
      });
      if (existing) {
        res.status(409).json({ error: `Term ${academicYear} ${term} already exists` });
        return;
      }

      const created = await prisma.academicTerm.create({
        data: {
          academicYear,
          term: term as SemesterTerm,
          startDate: startDate ? new Date(startDate) : computeTermDates(academicYear, term as SemesterTerm).startDate,
          endDate: endDate ? new Date(endDate) : computeTermDates(academicYear, term as SemesterTerm).endDate,
        },
      });
      res.status(201).json(created);
    } catch (error) {
      console.error('Create term error:', error);
      res.status(500).json({ error: 'Failed to create academic term' });
    }
  }
);

// POST /api/v1/terms/generate-year - Admin creates all 3 terms for an academic year
termsRouter.post(
  '/generate-year',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { academicYear } = req.body as { academicYear?: string };
      if (!academicYear || !/^\d{4}-\d{4}$/.test(academicYear)) {
        res.status(400).json({ error: 'academicYear must be in the format YYYY-YYYY (e.g. 2026-2027)' });
        return;
      }
      const created = await generateFullYear(academicYear);
      const terms = await prisma.academicTerm.findMany({
        orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
      });
      res.json({ created, terms });
    } catch (error) {
      console.error('Generate year terms error:', error);
      res.status(500).json({ error: 'Failed to generate academic year terms' });
    }
  }
);

// PATCH /api/v1/terms/:id - Admin edits an existing term (dates and/or identity)
termsRouter.patch(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const { academicYear, term, startDate, endDate, isActive } = req.body as {
        academicYear?: string;
        term?: string;
        startDate?: string;
        endDate?: string;
        isActive?: boolean;
      };

      const existing = await prisma.academicTerm.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'Academic term not found' });
        return;
      }

      if (term && !Object.values(SemesterTerm).includes(term as SemesterTerm)) {
        res.status(400).json({ error: 'Invalid term value' });
        return;
      }

      const newYear = academicYear ?? existing.academicYear;
      const newTerm = term ? (term as SemesterTerm) : existing.term;
      if (newYear !== existing.academicYear || newTerm !== existing.term) {
        const conflict = await prisma.academicTerm.findUnique({
          where: { academicYear_term: { academicYear: newYear, term: newTerm } },
        });
        if (conflict && conflict.id !== id) {
          res.status(409).json({ error: `Term ${newYear} ${newTerm} already exists` });
          return;
        }
      }

      const updated = await prisma.academicTerm.update({
        where: { id },
        data: {
          ...(academicYear ? { academicYear } : {}),
          ...(term ? { term: term as SemesterTerm } : {}),
          ...(startDate ? { startDate: new Date(startDate) } : {}),
          ...(endDate ? { endDate: new Date(endDate) } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
        },
      });
      res.json(updated);
    } catch (error) {
      console.error('Update term error:', error);
      res.status(500).json({ error: 'Failed to update academic term' });
    }
  }
);

// PATCH /api/v1/terms/:id/activate - Set exclusively active term
termsRouter.patch(
  '/:id/activate',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);

      const term = await prisma.academicTerm.findUnique({ where: { id } });
      if (!term) {
        res.status(404).json({ error: 'Academic term not found' });
        return;
      }

      // Transaction: deactivate all, activate targeted
      const result = await prisma.$transaction([
        prisma.academicTerm.updateMany({
          data: { isActive: false },
        }),
        prisma.academicTerm.update({
          where: { id },
          data: { isActive: true },
        }),
      ]);

      res.json(result[1]);
    } catch (error) {
      console.error('Activate term error:', error);
      res.status(500).json({ error: 'Failed to activate academic term' });
    }
  }
);

// DELETE /api/v1/terms/:id - Delete an academic term
termsRouter.delete(
  '/:id',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const term = await prisma.academicTerm.findUnique({ where: { id } });
      if (!term) {
        res.status(404).json({ error: 'Academic term not found' });
        return;
      }
      if (term.isActive) {
        res.status(400).json({ error: 'Cannot delete the currently active term. Activate a different term first.' });
        return;
      }

      await prisma.academicTerm.delete({ where: { id } });
      res.json({ message: `Term ${term.academicYear} ${term.term} deleted successfully` });
    } catch (error) {
      console.error('Delete term error:', error);
      res.status(500).json({ error: 'Failed to delete academic term' });
    }
  }
);

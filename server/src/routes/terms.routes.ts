import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware';
import { UserRole, SemesterTerm } from '@prisma/client';
import { suggestTerms, computeTermDates } from '../services/termScheduler.service';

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

// POST /api/v1/terms - Admin creates a term explicitly (auto-suggested creation path)
termsRouter.post(
  '/',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const { academicYear, term } = req.body as { academicYear?: string; term?: string };
      if (!academicYear || !term || !Object.values(SemesterTerm).includes(term as SemesterTerm)) {
        res.status(400).json({ error: 'academicYear (e.g. 2026-2027) and term (FIRST_SEMESTER, SECOND_SEMESTER, SUMMER) are required' });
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
        data: { academicYear, term: term as SemesterTerm, ...computeTermDates(academicYear, term as SemesterTerm) },
      });
      res.status(201).json(created);
    } catch (error) {
      console.error('Create term error:', error);
      res.status(500).json({ error: 'Failed to create academic term' });
    }
  }
);

// POST /api/v1/terms/suggest - Admin triggers generation of missing upcoming terms
termsRouter.post(
  '/suggest',
  authenticateToken,
  requireRoles(UserRole.ADMIN),
  async (req: Request, res: Response) => {
    try {
      const count = await suggestTerms(3);
      const terms = await prisma.academicTerm.findMany({
        orderBy: [{ academicYear: 'desc' }, { term: 'asc' }],
      });
      res.json({ created: count, terms });
    } catch (error) {
      console.error('Suggest terms error:', error);
      res.status(500).json({ error: 'Failed to suggest academic terms' });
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

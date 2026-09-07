import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware';
import { UserRole } from '@prisma/client';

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

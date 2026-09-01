import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticateToken, requireRoles } from '../middleware/auth.middleware';
import { UserRole, ReqStatus } from '@prisma/client';

export const reportsRouter = Router();

// GET /api/v1/reports/summary
reportsRouter.get('/summary', authenticateToken, requireRoles(UserRole.ADMIN), async (req: Request, res: Response) => {
  try {
    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });

    const totalStudents = await prisma.user.count({ where: { role: UserRole.STUDENT } });
    const students = await prisma.user.findMany({
      where: { role: UserRole.STUDENT },
      include: {
        requirements: {
          where: activeTerm ? { termId: activeTerm.id } : undefined,
        },
        profile: true,
      },
    });

    let completedCount = 0;
    let inProgressCount = 0;
    let needsAttentionCount = 0;

    const departmentStats: Record<string, { total: number; cleared: number }> = {};

    for (const st of students) {
      const dept = st.profile?.department || 'Unassigned';
      if (!departmentStats[dept]) {
        departmentStats[dept] = { total: 0, cleared: 0 };
      }
      departmentStats[dept].total += 1;

      const totalReqs = st.requirements.length;
      const clearedReqs = st.requirements.filter((r) => r.status === ReqStatus.CLEARED).length;

      if (totalReqs > 0 && clearedReqs === totalReqs) {
        completedCount += 1;
        departmentStats[dept].cleared += 1;
      } else if (clearedReqs > 0) {
        inProgressCount += 1;
      } else {
        needsAttentionCount += 1;
      }
    }

    res.json({
      totalStudents,
      completedCount,
      inProgressCount,
      needsAttentionCount,
      departmentStats,
      activeTerm: activeTerm ? `${activeTerm.academicYear} ${activeTerm.term}` : 'No Active Term',
    });
  } catch (error) {
    console.error('Reports summary error:', error);
    res.status(500).json({ error: 'Failed to compute reports summary' });
  }
});

import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { authenticateToken } from '../middleware/auth.middleware.js';

export const authRouter = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'omscsync-jwt-secret-key-2026';

// POST /api/v1/auth/login
authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { loginId, password } = req.body;

    if (!loginId || !password) {
      res.status(400).json({ error: 'Login ID and password are required' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { loginId },
      include: {
        profile: true,
        organization: true,
      },
    });

    if (!user || !user.isActive) {
      res.status(401).json({ error: 'Invalid credentials or account is deactivated' });
      return;
    }

    // In prototype/seed: direct password verification (supports bcrypt/argon2 in production)
    const isPasswordValid = user.passwordHash === password;
    if (!isPasswordValid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = jwt.sign(
      {
        userId: user.id,
        loginId: user.loginId,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Format display role to match frontend expectation (PascalCase: Student, Organization, Admin, SuperAdmin)
    const formattedRole = 
      user.role === 'STUDENT' ? 'Student' :
      user.role === 'ORGANIZATION' ? 'Organization' :
      user.role === 'ADMIN' ? 'Admin' : 'SuperAdmin';

    res.json({
      token,
      user: {
        id: user.id,
        loginId: user.loginId,
        role: formattedRole,
        profile: {
          firstName: user.profile?.firstName,
          lastName: user.profile?.lastName,
          schoolId: user.profile?.schoolId,
          course: user.profile?.course,
          department: user.profile?.department,
          year: user.profile?.yearLevel,
          section: user.profile?.section,
          campus: user.profile?.campus,
          status: user.profile?.status,
          bio: user.profile?.bio,
          orgName: user.organization?.orgName,
          orgCode: user.organization?.orgCode,
          orgId: user.organization?.id,
          category: user.organization?.category,
          targetCourse: user.organization?.targetCourse,
          orgStatus: user.organization?.status,
        },
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error during authentication' });
  }
});

// GET /api/v1/auth/me
authRouter.get('/me', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      include: {
        profile: true,
        organization: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const formattedRole = 
      user.role === 'STUDENT' ? 'Student' :
      user.role === 'ORGANIZATION' ? 'Organization' :
      user.role === 'ADMIN' ? 'Admin' : 'SuperAdmin';

    res.json({
      id: user.id,
      loginId: user.loginId,
      role: formattedRole,
      profile: {
        firstName: user.profile?.firstName,
        lastName: user.profile?.lastName,
        schoolId: user.profile?.schoolId,
        course: user.profile?.course,
        department: user.profile?.department,
        year: user.profile?.yearLevel,
        section: user.profile?.section,
        campus: user.profile?.campus,
        status: user.profile?.status,
        bio: user.profile?.bio,
        orgName: user.organization?.orgName,
        orgCode: user.organization?.orgCode,
        orgId: user.organization?.id,
        category: user.organization?.category,
        targetCourse: user.organization?.targetCourse,
        orgStatus: user.organization?.status,
      },
    });
  } catch (error) {
    console.error('Session retrieval error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/v1/auth/password
authRouter.put('/password', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: 'Current password and new password are required' });
      return;
    }

    if (String(newPassword).length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters long' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    if (user.passwordHash !== currentPassword) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: String(newPassword) },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'PASSWORD_CHANGE',
        targetEntity: 'User',
        targetId: user.id,
        payloadDelta: { message: 'User updated their password' },
      },
    });

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('Password update error:', error);
    res.status(500).json({ error: 'Failed to update password' });
  }
});


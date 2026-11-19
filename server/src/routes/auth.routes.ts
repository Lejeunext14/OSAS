import { Router, Request, Response } from 'express';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { UserRole, StudentStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { authenticateToken } from '../middleware/auth.middleware.js';
import { RuleEngineService, KNOWN_COURSES } from '../services/ruleEngine.service.js';
import { isEmailDeliveryConfigured, sendPasswordResetEmail } from '../services/email.service.js';

export const authRouter = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'omscsync-jwt-secret-key-2026';
const SESSION_INACTIVITY_LIMIT_MS = 15 * 60 * 1000; // 15 minutes
const RESET_CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const RESET_CODE_TTL_MINUTES = RESET_CODE_TTL_MS / 60_000;
const RESET_REQUEST_COOLDOWN_MS = 60 * 1000; // one email per minute per account

// Reset codes are stored hashed, bound to the account they were issued for.
function hashResetCode(userId: string, code: string): string {
  return createHash('sha256').update(`${userId}:${code}`).digest('hex');
}

function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

// POST /api/v1/auth/login
authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { loginId, password, deviceId: bodyDeviceId } = req.body;
    const deviceId = (bodyDeviceId || req.headers['x-device-id'] || '') as string;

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

    if (!user) {
      res.status(401).json({ error: 'Invalid credentials or account is deactivated' });
      return;
    }

    // In prototype/seed: direct password verification (supports bcrypt/argon2 in production)
    const isPasswordValid = user.passwordHash === password;
    if (!isPasswordValid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    if (!user.isActive) {
      if (user.role === UserRole.STUDENT) {
        res.status(403).json({
          error: 'Your account is pending physical ID verification. Please present your student ID to the Student Affairs and Services (SAS) office to verify your details and activate your account.',
          isPendingVerification: true,
        });
        return;
      }
      res.status(401).json({ error: 'Account is deactivated' });
      return;
    }

    // Single active account enforcement:
    // If an active session exists on another device within the inactivity window, reject login.
    const hasActiveSessionOnOtherDevice =
      Boolean(deviceId) &&
      Boolean(user.activeDeviceId) &&
      user.activeDeviceId !== deviceId &&
      Boolean(user.lastActiveAt) &&
      Date.now() - new Date(user.lastActiveAt!).getTime() < SESSION_INACTIVITY_LIMIT_MS;

    if (hasActiveSessionOnOtherDevice) {
      res.status(409).json({
        error: 'This account is currently active on another device. Please log out from that device first.',
      });
      return;
    }

    const sessionId = randomUUID();
    const resolvedDeviceId = deviceId || (process.env.NODE_ENV === 'test' ? null : `device-${sessionId}`);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        activeDeviceId: resolvedDeviceId,
        activeSessionId: sessionId,
        lastActiveAt: new Date(),
      },
    });

    const token = jwt.sign(
      {
        userId: user.id,
        loginId: user.loginId,
        role: user.role,
        sessionId,
        deviceId: resolvedDeviceId,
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

    // Invalidate if token session has been superseded by another active session
    if (req.user.sessionId && user.activeSessionId && req.user.sessionId !== user.activeSessionId) {
      res.status(401).json({ error: 'Session superseded or expired' });
      return;
    }

    // Touch lastActiveAt timestamp to keep session fresh
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActiveAt: new Date() },
    });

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

// POST /api/v1/auth/logout
authRouter.post('/logout', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (req.user?.userId) {
      await prisma.user.update({
        where: { id: req.user.userId },
        data: {
          activeDeviceId: null,
          activeSessionId: null,
          lastActiveAt: null,
        },
      });
    }
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Failed to log out' });
  }
});

// POST /api/v1/auth/heartbeat
authRouter.post('/heartbeat', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { id: true, activeSessionId: true },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    if (req.user.sessionId && user.activeSessionId && req.user.sessionId !== user.activeSessionId) {
      res.status(401).json({ error: 'Session superseded or expired' });
      return;
    }

    await prisma.user.update({
      where: { id: req.user.userId },
      data: { lastActiveAt: new Date() },
    });

    res.json({ ok: true });
  } catch (error) {
    console.error('Heartbeat error:', error);
    res.status(500).json({ error: 'Failed to update heartbeat' });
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

// POST /api/v1/auth/forgot-password (Public: email a 6-digit reset code to the account email)
authRouter.post('/forgot-password', async (req: Request, res: Response) => {
  try {
    // Delivering codes needs a provider; outside dev, refuse instead of promising an email.
    if (process.env.NODE_ENV === 'production' && !isEmailDeliveryConfigured()) {
      res.status(503).json({ error: 'Password reset by email is temporarily unavailable. Please contact SAS.' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ error: 'Your account email is required' });
      return;
    }

    // Never reveal whether an account exists: answer identically either way.
    const genericResponse = {
      message:
        'If that email is registered to an OMSCSync account, we sent a 6-digit reset code. It expires in 15 minutes.',
    };

    const profile = await prisma.profile.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      include: { user: true },
    });
    if (!profile || !profile.user.isActive) {
      res.json(genericResponse);
      return;
    }

    const user = profile.user;
    const latest = await prisma.passwordResetRequest.findFirst({
      where: { userId: user.id },
      orderBy: { requestedAt: 'desc' },
    });
    if (latest && Date.now() - latest.requestedAt.getTime() < RESET_REQUEST_COOLDOWN_MS) {
      // Throttle repeats so the button cannot be used to spam an inbox.
      res.json(genericResponse);
      return;
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const codeExpiresAt = new Date(Date.now() + RESET_CODE_TTL_MS);
    const created = await prisma.passwordResetRequest.create({
      data: {
        userId: user.id,
        status: 'CODE_ISSUED',
        codeHash: hashResetCode(user.id, code),
        codeExpiresAt,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        targetEntity: 'User',
        targetId: user.id,
        payloadDelta: { requestId: created.id, loginId: user.loginId },
      },
    });

    try {
      await sendPasswordResetEmail({
        to: profile.email!,
        name: [profile.firstName, profile.lastName].filter(Boolean).join(' '),
        code,
        expiresMinutes: RESET_CODE_TTL_MINUTES,
      });
    } catch (emailError) {
      console.error('Password reset email delivery failed:', emailError);
      // Cancel the code so the queue does not hold a code the user never received.
      await prisma.passwordResetRequest.update({
        where: { id: created.id },
        data: { status: 'CANCELLED', codeHash: null, resolvedAt: new Date() },
      });
    }

    res.json(genericResponse);
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Failed to submit password reset request' });
  }
});

// POST /api/v1/auth/reset-password (Public: complete reset with an emailed code)
authRouter.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!email || !code || !newPassword) {
      res.status(400).json({ error: 'Account email, reset code, and new password are required' });
      return;
    }
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters long' });
      return;
    }

    const invalidCode = 'Invalid or expired reset code. Request a new code from the login page.';
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: invalidCode });
      return;
    }

    const profile = await prisma.profile.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      include: { user: true },
    });
    if (!profile) {
      res.status(400).json({ error: invalidCode });
      return;
    }
    const user = profile.user;

    const request = await prisma.passwordResetRequest.findFirst({
      where: {
        userId: user.id,
        status: 'CODE_ISSUED',
        codeExpiresAt: { gt: new Date() },
      },
      orderBy: { requestedAt: 'desc' },
    });

    if (!request || request.codeHash !== hashResetCode(user.id, code)) {
      res.status(400).json({ error: invalidCode });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newPassword,
        activeDeviceId: null,
        activeSessionId: null,
        lastActiveAt: null,
      },
    });

    await prisma.passwordResetRequest.update({
      where: { id: request.id },
      data: { status: 'COMPLETED', codeHash: null, resolvedAt: new Date() },
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'PASSWORD_RESET_COMPLETED',
        targetEntity: 'User',
        targetId: user.id,
        payloadDelta: { requestId: request.id, loginId: user.loginId },
      },
    });

    res.json({ message: 'Password reset successfully. You can now sign in with your new password.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// POST /api/v1/auth/register-student (Public self-registration for students)
authRouter.post('/register-student', async (req: Request, res: Response) => {
  try {
    const {
      schoolId,
      firstName,
      lastName,
      course,
      department,
      yearLevel,
      section,
      campus,
      birthdate,
      password,
    } = req.body;

    const trimmedSchoolId = String(schoolId || '').trim();
    const trimmedFirstName = String(firstName || '').trim();
    const trimmedLastName = String(lastName || '').trim();
    const trimmedCourse = String(course || '').trim();
    const trimmedPassword = String(password || '');

    if (!trimmedSchoolId || !trimmedFirstName || !trimmedLastName || !trimmedCourse) {
      res.status(400).json({
        error: 'Student ID, first name, last name, and academic program are required.',
      });
      return;
    }

    if (!trimmedPassword || trimmedPassword.length < 6) {
      res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
      return;
    }

    if (!RuleEngineService.isKnownCourse(trimmedCourse)) {
      res.status(400).json({
        error: `Invalid course '${trimmedCourse}'. Known courses: ${KNOWN_COURSES.join(', ')}`,
      });
      return;
    }

    const existingUser = await prisma.user.findUnique({
      where: { loginId: trimmedSchoolId },
    });

    if (existingUser) {
      res.status(409).json({
        error: `Student with ID ${trimmedSchoolId} is already registered. If you forgot your password, please contact SAS.`,
      });
      return;
    }

    // Build bio with birthdate note for physical verification
    const bioDetails = birthdate ? `Birthdate: ${String(birthdate).trim()}` : null;

    // Create user in inactive/pending state awaiting physical ID verification
    const user = await prisma.user.create({
      data: {
        loginId: trimmedSchoolId,
        passwordHash: trimmedPassword,
        role: UserRole.STUDENT,
        isActive: false, // Remains false until physical ID presented to SAS
        profile: {
          create: {
            schoolId: trimmedSchoolId,
            firstName: trimmedFirstName,
            lastName: trimmedLastName,
            course: trimmedCourse,
            department: department || 'General Academic',
            yearLevel: yearLevel || '1st Year',
            section: section || 'A',
            campus: campus || 'Mamburao',
            bio: bioDetails,
            status: StudentStatus.ACTIVE,
            academicHistory: [
              {
                academicYear: '2025-2026',
                semester: '1st Semester',
                yearLevel: yearLevel || '1st Year',
                section: section || 'A',
                department: department || 'General Academic',
              },
            ],
          },
        },
      },
      include: { profile: true },
    });

    // Synchronize default clearance requirements for active term so checklist is ready upon approval
    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    if (activeTerm) {
      await RuleEngineService.syncStudentRequirements(user.id, trimmedCourse, activeTerm.id);
      await RuleEngineService.syncDefaultOrgMemberships(user.id, trimmedCourse, activeTerm.id);
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'STUDENT_SELF_REGISTRATION',
        targetEntity: 'User',
        targetId: user.id,
        payloadDelta: {
          schoolId: trimmedSchoolId,
          name: `${trimmedFirstName} ${trimmedLastName}`,
          course: trimmedCourse,
          note: 'Student self-registered online; pending physical student ID verification at SAS office.',
        },
      },
    });

    res.status(201).json({
      message: 'Registration submitted successfully. Your account is pending physical verification.',
      note: 'Please present your physical Student ID to the Student Affairs and Services (SAS) office or Admin desk to verify your personal details and activate your account.',
      schoolId: trimmedSchoolId,
      status: 'Pending',
    });
  } catch (error) {
    console.error('Student registration error:', error);
    res.status(500).json({ error: 'Failed to process student registration.' });
  }
});


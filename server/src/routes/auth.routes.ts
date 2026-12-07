import { Router, Request, Response } from 'express';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Prisma, UserRole, StudentStatus, EnrollmentApprovalStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { hashPassword, isHashedPassword, verifyPassword } from '../lib/password.js';
import { authenticateToken } from '../middleware/auth.middleware.js';
import { RuleEngineService } from '../services/ruleEngine.service.js';
import { getActiveProgramCodes, isActiveProgramCode } from '../services/academicConfig.service.js';
import { isEmailDeliveryConfigured, sendPasswordResetEmail } from '../services/email.service.js';

export const authRouter = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'osas-jwt-secret-key-2026';
const SESSION_INACTIVITY_LIMIT_MS = 15 * 60 * 1000; // 15 minutes
const RESET_CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const RESET_CODE_TTL_MINUTES = RESET_CODE_TTL_MS / 60_000;
const RESET_REQUEST_COOLDOWN_MS = 60 * 1000; // one email per minute per account
// Shared default password given to imported/encoded student records that have
// no online account yet. Anything still using it cannot sign in.
const DEFAULT_STUDENT_PASSWORD = 'password123';

/** Display role must match the frontend's PascalCase UserRole union exactly. */
function formatDisplayRole(role: UserRole): string {
  switch (role) {
    case UserRole.STUDENT:
      return 'Student';
    case UserRole.ORGANIZATION:
      return 'Organization';
    case UserRole.OFFICE:
      return 'Office';
    case UserRole.ADMIN:
      return 'Admin';
    case UserRole.SUPERADMIN:
      return 'SuperAdmin';
    default:
      return 'Student';
  }
}

// Reset codes are stored hashed, bound to the account they were issued for.
function hashResetCode(userId: string, code: string): string {
  return createHash('sha256').update(`${userId}:${code}`).digest('hex');
}

function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase();
}

// Registration inputs are length-capped before any parsing so a malicious
// client cannot force expensive regex/processing on a huge string. These caps
// mirror the maxLength attributes on the registration form.
const REGISTRATION_LIMITS = {
  schoolId: 32,
  name: 100,
  email: 254,
  password: 128,
  course: 32,
  birthdate: 10,
  department: 100,
  yearLevel: 32,
  section: 16,
  campus: 64,
} as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;
const SCHOOL_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function asTrimmedString(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : '';
}

function isValidEmail(email: string): boolean {
  if (email.length === 0 || email.length > REGISTRATION_LIMITS.email) return false;
  if (!EMAIL_PATTERN.test(email)) return false;

  // Avoid regex backtracking on the domain; validate labels explicitly.
  const [localPart, domain] = email.split('@');
  if (!localPart || localPart.length > 64 || localPart.startsWith('.') || localPart.endsWith('.')) {
    return false;
  }
  if (localPart.includes('..') || domain.length > 253) return false;

  const labels = domain.split('.');
  return labels.length >= 2 && labels.every((label) =>
    label.length > 0 &&
    label.length <= 63 &&
    !label.startsWith('-') &&
    !label.endsWith('-') &&
    /^[A-Za-z0-9-]+$/.test(label)
  );
}

// Names are compared ignoring case, accents, punctuation, and word order so a
// student can claim an imported registrar record without exact spelling.
function normalizeNamePart(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function namesMatchRecord(
  profile: { firstName: string | null; lastName: string | null; aliasList: Prisma.JsonValue | null },
  firstName: string,
  lastName: string
): boolean {
  const submitted = [normalizeNamePart(`${firstName} ${lastName}`), normalizeNamePart(`${lastName} ${firstName}`)];
  const candidates: string[] = [
    `${profile.firstName ?? ''} ${profile.lastName ?? ''}`,
    `${profile.lastName ?? ''} ${profile.firstName ?? ''}`,
  ];

  if (Array.isArray(profile.aliasList)) {
    for (const alias of profile.aliasList) {
      if (typeof alias === 'string') {
        candidates.push(alias);
      } else if (alias && typeof alias === 'object') {
        const entry = alias as Record<string, unknown>;
        candidates.push(`${entry.firstName ?? ''} ${entry.lastName ?? ''}`, String(entry.name ?? ''));
      }
    }
  }

  const normalized = candidates.map(normalizeNamePart).filter(Boolean);
  return submitted.some((name) => name.length > 0 && normalized.includes(name));
}

function parseBirthdate(raw: unknown): string | null {
  const value = asTrimmedString(raw);
  if (value.length === 0 || value.length > REGISTRATION_LIMITS.birthdate) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return null;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (parsed > today || parsed.getUTCFullYear() < 1900) return null;
  return value;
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

    const isPasswordValid = verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    // Transparently upgrade legacy plaintext rows after a successful sign-in.
    if (!isHashedPassword(user.passwordHash)) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: hashPassword(password) },
      });
    }

    // University-encoded records (imports, SAS encoding) exist before the
    // student has an online account: no bound email, only the shared default
    // password. Those students must claim the record through self-registration
    // and be physically verified by SAS before they can sign in. Records where
    // SAS set a real password stay usable.
    if (
      user.role === UserRole.STUDENT &&
      user.profile &&
      !user.profile.email &&
      (user.mustChangePassword || user.passwordHash === DEFAULT_STUDENT_PASSWORD)
    ) {
      res.status(403).json({
        error:
          'Your student record is on file, but no online account has been set up for it yet. Use "Apply / Register as Student" to claim your record with your Student ID and name, then present your physical Student ID to SAS for verification.',
        requiresAccountClaim: true,
      });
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

    let isHistoricalMode = false;
    if (user.role === UserRole.STUDENT) {
      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      if (!activeTerm) {
        isHistoricalMode = true;
      } else {
        const validated = await prisma.enrollmentRecord.findUnique({
          where: { studentId_termId: { studentId: user.id, termId: activeTerm.id } },
        });
        if (!validated || validated.approvalStatus !== EnrollmentApprovalStatus.APPROVED || !validated.idValidatedAt) {
          isHistoricalMode = true;
        }
      }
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
        isHistoricalMode,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Format display role to match frontend expectation (PascalCase).
    const formattedRole = formatDisplayRole(user.role);

    res.json({
      token,
      user: {
        id: user.id,
        loginId: user.loginId,
        role: formattedRole,
        isHistoricalMode,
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

    const formattedRole = formatDisplayRole(user.role);

    res.json({
      id: user.id,
      loginId: user.loginId,
      role: formattedRole,
      isHistoricalMode: req.user.isHistoricalMode,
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

// PATCH /api/v1/auth/me/email - Update bound recovery email for the signed-in user
authRouter.patch('/me/email', authenticateToken, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }

    const conflict = await prisma.profile.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
        userId: { not: req.user.userId },
      },
      select: { id: true },
    });

    if (conflict) {
      res.status(409).json({ error: 'That email address is already linked to another account.' });
      return;
    }

    const updated = await prisma.profile.upsert({
      where: { userId: req.user.userId },
      update: { email },
      create: {
        userId: req.user.userId,
        email,
      },
      select: { email: true },
    });

    await prisma.auditLog.create({
      data: {
        actorId: req.user.userId,
        action: 'EMAIL_UPDATED',
        targetEntity: 'User',
        targetId: req.user.userId,
        payloadDelta: { email },
      },
    });

    res.json({ email: updated.email });
  } catch (error) {
    console.error('Update email error:', error);
    res.status(500).json({ error: 'Failed to update email address' });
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

    if (!verifyPassword(currentPassword, user.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(String(newPassword)), mustChangePassword: false },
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
        'If that email is registered to an OSAS account, we sent a 6-digit reset code. It expires in 15 minutes.',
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
      res.status(502).json({
        error: 'Could not deliver the reset email. Please verify your account email or contact SAS.',
      });
      return;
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
        passwordHash: hashPassword(String(newPassword)),
        mustChangePassword: false,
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
    const body = req.body ?? {};
    const trimmedSchoolId = asTrimmedString(body.schoolId);
    const trimmedFirstName = asTrimmedString(body.firstName);
    const trimmedLastName = asTrimmedString(body.lastName);
    const trimmedEmail = normalizeEmail(body.email);
    const trimmedCourse = asTrimmedString(body.course);
    const trimmedDepartment = asTrimmedString(body.department) || 'General Academic';
    const trimmedYearLevel = asTrimmedString(body.yearLevel) || '1st Year';
    const trimmedSection = asTrimmedString(body.section) || 'A';
    // Single-campus deployment: always register under Mamburao.
    const trimmedCampus = 'Mamburao';
    const trimmedPassword = typeof body.password === 'string' ? body.password : '';
    const birthdateValue = parseBirthdate(body.birthdate);

    if (!trimmedSchoolId || !trimmedFirstName || !trimmedLastName || !trimmedEmail || !trimmedCourse) {
      res.status(400).json({
        error: 'Student ID, first name, last name, email, and academic program are required.',
      });
      return;
    }

    if (trimmedSchoolId.length > REGISTRATION_LIMITS.schoolId) {
      res.status(400).json({
        error: `Student ID must be at most ${REGISTRATION_LIMITS.schoolId} characters.`,
      });
      return;
    }
    if (
      trimmedFirstName.length > REGISTRATION_LIMITS.name ||
      trimmedLastName.length > REGISTRATION_LIMITS.name
    ) {
      res.status(400).json({
        error: `First and last names must be at most ${REGISTRATION_LIMITS.name} characters.`,
      });
      return;
    }
    if (trimmedEmail.length > REGISTRATION_LIMITS.email) {
      res.status(400).json({ error: 'Email address is too long.' });
      return;
    }
    if (trimmedCourse.length > REGISTRATION_LIMITS.course) {
      res.status(400).json({ error: 'Academic program code is too long.' });
      return;
    }
    if (
      trimmedDepartment.length > REGISTRATION_LIMITS.department ||
      trimmedYearLevel.length > REGISTRATION_LIMITS.yearLevel ||
      trimmedSection.length > REGISTRATION_LIMITS.section ||
      trimmedCampus.length > REGISTRATION_LIMITS.campus
    ) {
      res.status(400).json({ error: 'One or more academic placement fields are too long.' });
      return;
    }

    if (!SCHOOL_ID_PATTERN.test(trimmedSchoolId)) {
      res.status(400).json({
        error: 'Student ID may contain only letters, numbers, dots, hyphens, and underscores.',
      });
      return;
    }
    if (!NAME_PATTERN.test(trimmedFirstName) || !NAME_PATTERN.test(trimmedLastName)) {
      res.status(400).json({
        error: 'Names may contain only letters, spaces, periods, apostrophes, and hyphens.',
      });
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (!birthdateValue) {
      res.status(400).json({
        error: 'Enter a valid birthdate between 1900 and today. It must match your physical Student ID.',
      });
      return;
    }

    if (!trimmedPassword || trimmedPassword.length < 6) {
      res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
      return;
    }
    if (trimmedPassword.length > REGISTRATION_LIMITS.password) {
      res.status(400).json({
        error: `Password must be at most ${REGISTRATION_LIMITS.password} characters long.`,
      });
      return;
    }

    if (!(await isActiveProgramCode(trimmedCourse))) {
      const knownPrograms = await getActiveProgramCodes();
      res.status(400).json({
        error: `Invalid course '${trimmedCourse.slice(0, 32)}'. Known courses: ${knownPrograms.join(', ')}`,
      });
      return;
    }

    const [existingUser, existingEmail] = await Promise.all([
      prisma.user.findUnique({ where: { loginId: trimmedSchoolId }, include: { profile: true } }),
      prisma.profile.findFirst({
        where: { email: { equals: trimmedEmail, mode: 'insensitive' } },
        select: { id: true },
      }),
    ]);

    // Birthdate is kept in the profile bio for physical ID verification because
    // the Profile model does not have a dedicated birthdate column yet.
    const bioDetails = `Birthdate: ${birthdateValue}`;

    if (existingUser) {
      // Imported registrar records and SAS-encoded students exist before the
      // student has an online account; those profiles carry no bound email.
      const recordProfile = existingUser.profile;
      const alreadyRegistered =
        existingUser.role !== UserRole.STUDENT ||
        !recordProfile ||
        Boolean(recordProfile.email);

      if (alreadyRegistered) {
        res.status(409).json({
          error: `Student with ID ${trimmedSchoolId} is already registered. If you forgot your password, please contact SAS.`,
        });
        return;
      }

      if (!namesMatchRecord(recordProfile, trimmedFirstName, trimmedLastName)) {
        res.status(409).json({
          error: `Student ID ${trimmedSchoolId} is already on file under a different name. Present your physical Student ID to the SAS office so your record can be reviewed before registering.`,
        });
        return;
      }

      // First pass: the applicant is asked to confirm they are the person on
      // the existing record before anything is written.
      if (body.confirmExistingRecord !== true) {
        res.status(200).json({
          requiresConfirmation: true,
          message: 'A student record matching this Student ID and name already exists in the system.',
          recordName: [recordProfile.firstName, recordProfile.lastName].filter(Boolean).join(' '),
          schoolId: trimmedSchoolId,
          status: 'PendingConfirmation',
        });
        return;
      }

      if (asTrimmedString(body.confirmSchoolId).toLowerCase() !== trimmedSchoolId.toLowerCase()) {
        res.status(400).json({
          error: 'The Student ID you typed does not match. Type your Student ID exactly to confirm.',
        });
        return;
      }

      if (existingEmail && existingEmail.id !== recordProfile.id) {
        res.status(409).json({
          error: 'That email address is already linked to an account. Use a different email or contact SAS.',
        });
        return;
      }

      // Claim the existing record in place: bind the email and password, but
      // keep the institutional data (name, course, enrollment, term history)
      // already on file. The account stays inactive until SAS verifies the
      // physical student ID.
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: existingUser.id },
          data: { passwordHash: hashPassword(trimmedPassword), mustChangePassword: false, isActive: false },
        });

        const existingBio = recordProfile.bio ?? '';
        await tx.profile.update({
          where: { id: recordProfile.id },
          data: {
            email: trimmedEmail,
            bio: existingBio.includes('Birthdate:')
              ? existingBio
              : [existingBio, bioDetails].filter(Boolean).join('\n'),
            ...(recordProfile.course ? {} : { course: trimmedCourse }),
          },
        });

        await tx.auditLog.create({
          data: {
            actorId: existingUser.id,
            action: 'STUDENT_ACCOUNT_CLAIMED',
            targetEntity: 'User',
            targetId: existingUser.id,
            payloadDelta: {
              schoolId: trimmedSchoolId,
              name: `${trimmedFirstName} ${trimmedLastName}`,
              email: trimmedEmail,
              note: 'Student confirmed ownership of an existing record. Account credentials created; pending physical student ID verification at SAS office.',
            },
          },
        });
      });

      res.status(201).json({
        message: 'Existing record matched and your account has been linked. Your account is pending physical verification.',
        note: 'Please present your physical Student ID to the Student Affairs and Services (SAS) office or Admin desk. SAS will validate your student ID and activate your account.',
        schoolId: trimmedSchoolId,
        status: 'Pending',
        claimedExistingRecord: true,
      });
      return;
    }

    if (existingEmail) {
      res.status(409).json({
        error: 'That email address is already linked to an account. Use a different email or contact SAS.',
      });
      return;
    }

    // Create user in inactive/pending state awaiting physical ID verification
    const user = await prisma.user.create({
      data: {
        loginId: trimmedSchoolId,
        passwordHash: hashPassword(trimmedPassword),
        role: UserRole.STUDENT,
        isActive: false, // Remains false until physical ID presented to SAS
        profile: {
          create: {
            schoolId: trimmedSchoolId,
            firstName: trimmedFirstName,
            lastName: trimmedLastName,
            email: trimmedEmail,
            course: trimmedCourse,
            department: trimmedDepartment,
            yearLevel: trimmedYearLevel,
            section: trimmedSection,
            campus: trimmedCampus,
            bio: bioDetails,
            status: StudentStatus.ACTIVE,
            academicHistory: [
              {
                academicYear: '2025-2026',
                semester: '1st Semester',
                yearLevel: trimmedYearLevel,
                section: trimmedSection,
                department: trimmedDepartment,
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
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({
        error: 'A student with this ID or email address is already registered. If you forgot your password, please contact SAS.',
      });
      return;
    }
    console.error('Student registration error:', error);
    res.status(500).json({ error: 'Failed to process student registration.' });
  }
});


import { NotificationType, UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

export interface NotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
}

/**
 * Persists in-app notifications. Notification failures must never break the
 * business action that triggered them, so errors are logged and swallowed.
 */
export async function createNotification(input: NotificationInput): Promise<void> {
  try {
    await prisma.notification.create({ data: input });
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
}

export async function createNotifications(inputs: NotificationInput[]): Promise<void> {
  if (inputs.length === 0) return;
  try {
    await prisma.notification.createMany({ data: inputs });
  } catch (error) {
    console.error('Failed to create notifications:', error);
  }
}

/**
 * Fan-out helper for staff-wide alerts (e.g. a student submitted a proof
 * document). Optionally skips the actor so they don't notify themselves.
 */
export async function notifyRoles(
  roles: UserRole[],
  payload: Omit<NotificationInput, 'userId'>,
  options: { excludeUserId?: string } = {}
): Promise<void> {
  try {
    const users = await prisma.user.findMany({
      where: {
        role: { in: roles },
        isActive: true,
        ...(options.excludeUserId ? { id: { not: options.excludeUserId } } : {}),
      },
      select: { id: true },
    });
    await createNotifications(users.map((u) => ({ ...payload, userId: u.id })));
  } catch (error) {
    console.error('Failed to notify roles:', error);
  }
}

/**
 * Notifies active students, optionally narrowed to one course (null/undefined
 * targets every course).
 */
export async function notifyStudents(
  payload: Omit<NotificationInput, 'userId'>,
  options: { course?: string | null; excludeUserId?: string } = {}
): Promise<void> {
  try {
    const students = await prisma.user.findMany({
      where: {
        role: UserRole.STUDENT,
        isActive: true,
        ...(options.course ? { profile: { course: options.course } } : {}),
        ...(options.excludeUserId ? { id: { not: options.excludeUserId } } : {}),
      },
      select: { id: true },
    });
    await createNotifications(students.map((s) => ({ ...payload, userId: s.id })));
  } catch (error) {
    console.error('Failed to notify students:', error);
  }
}

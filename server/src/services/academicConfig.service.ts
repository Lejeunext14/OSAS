import { prisma } from '../lib/prisma.js';

/**
 * Shared defaults + lookups for admin-managed academic configuration
 * (programs, sections, year levels). Keeping these in one place means the
 * Settings API, student registration, imports, and enrollment validation all
 * agree on what a "known" program/section/year level is.
 */

export const DEFAULT_PROGRAMS = [
  { code: 'BSIT', name: 'Bachelor of Science in Information Technology' },
  { code: 'BEED', name: 'Bachelor of Elementary Education' },
  { code: 'BSBA-OM', name: 'Bachelor of Science in Business Administration major in Operations Management' },
  { code: 'BSBA-FM', name: 'Bachelor of Science in Business Administration major in Financial Management' },
  { code: 'BSOA', name: 'Bachelor of Science in Office Administration' },
];

export const DEFAULT_SECTIONS = ['A', 'B', 'C', 'D'];

export const DEFAULT_YEAR_LEVELS = [
  { name: '1st Year', order: 1 },
  { name: '2nd Year', order: 2 },
  { name: '3rd Year', order: 3 },
  { name: '4th Year', order: 4 },
];

export async function ensureProgramDefaults(): Promise<void> {
  if ((await prisma.program.count()) > 0) return;
  await prisma.program.createMany({ data: DEFAULT_PROGRAMS, skipDuplicates: true });
}

export async function ensureSectionDefaults(): Promise<void> {
  if ((await prisma.section.count()) > 0) return;
  await prisma.section.createMany({
    data: DEFAULT_SECTIONS.map((name) => ({ name })),
    skipDuplicates: true,
  });
}

export async function ensureYearLevelDefaults(): Promise<void> {
  if ((await prisma.yearLevel.count()) > 0) return;
  await prisma.yearLevel.createMany({ data: DEFAULT_YEAR_LEVELS, skipDuplicates: true });
}

/** Codes of every active program, in stable order. */
export async function getActiveProgramCodes(): Promise<string[]> {
  await ensureProgramDefaults();
  const rows = await prisma.program.findMany({
    where: { isActive: true },
    select: { code: true },
    orderBy: { code: 'asc' },
  });
  return rows.map((row) => row.code);
}

/** Codes of every program (active or not). */
export async function getKnownProgramCodes(): Promise<string[]> {
  await ensureProgramDefaults();
  const rows = await prisma.program.findMany({
    select: { code: true },
    orderBy: { code: 'asc' },
  });
  return rows.map((row) => row.code);
}

export async function isActiveProgramCode(code: string): Promise<boolean> {
  const trimmed = (code || '').trim();
  if (!trimmed) return false;
  await ensureProgramDefaults();
  const found = await prisma.program.findFirst({
    where: { code: { equals: trimmed, mode: 'insensitive' }, isActive: true },
    select: { id: true },
  });
  return Boolean(found);
}

export async function isKnownProgramCode(code: string): Promise<boolean> {
  const trimmed = (code || '').trim();
  if (!trimmed) return false;
  await ensureProgramDefaults();
  const found = await prisma.program.findFirst({
    where: { code: { equals: trimmed, mode: 'insensitive' } },
    select: { id: true },
  });
  return Boolean(found);
}

/** Case-insensitive membership helper for callers that already loaded the list. */
export function programCodeInList(code: string, codes: string[]): boolean {
  const normalized = (code || '').trim().toUpperCase();
  return codes.some((known) => known.trim().toUpperCase() === normalized);
}

import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import { UserRole, StudentStatus, Prisma, EnrollmentApprovalStatus } from '@prisma/client';
import { RuleEngineService } from './ruleEngine.service.js';
import { DEFAULT_SECTIONS, DEFAULT_YEAR_LEVELS, getActiveProgramCodes, programCodeInList } from './academicConfig.service.js';
import { publishImportBatchToArchive } from './importArchive.service.js';
import ExcelJS from 'exceljs';

export interface ParsedDataResult {
  headers: string[];
  suggestedMapping: Record<string, string>;
  totalRows: number;
  sampleRows: Record<string, string>[];
}

export interface ValidationItem {
  rowNumber: number;
  schoolId: string;
  firstName: string;
  lastName: string;
  course: string;
  yearLevel: string;
  section: string;
  department: string;
  campus: string;
  isValid: boolean;
  errors: string[];
  isDuplicateInFile: boolean;
  isExistingInDb: boolean;
  nameMatches?: boolean;
  hasNameDiscrepancy?: boolean;
  dbExistingName?: string;
  nameSimilarityScore?: number;
}

export interface ValidationResult {
  totalRecords: number;
  validCount: number;
  errorCount: number;
  duplicateCount: number;
  existingCount: number;
  records: ValidationItem[];
}

export interface ImportValidationIssue {
  /** 0-based position in the validRecords payload */
  index: number;
  schoolId: string;
  errors: string[];
}

/** Thrown by executeBatchImport when client-sent records fail server-side re-validation. */
export class ImportValidationError extends Error {
  constructor(
    public readonly invalidCount: number,
    public readonly invalidRecords: ImportValidationIssue[]
  ) {
    super(`Import rejected: ${invalidCount} record(s) failed server-side validation`);
    this.name = 'ImportValidationError';
  }
}

/** Quick-action an admin picks for a student whose imported name differs from the DB record. */
export type NameResolutionAction = 'UPDATE_PROFILE_NAME' | 'KEEP_BOTH_AS_ALIAS' | 'FLAG_FOR_SAS_REVIEW';

export interface NameResolution {
  schoolId: string;
  action: NameResolutionAction;
  /** DB name captured at validation time (informational, for audits). */
  dbExistingName?: string;
  /** Name as written in the imported file (informational, for audits). */
  incomingName?: string;
}

// Maps every target schema field to itself so re-validation can run the same
// per-row validation as /validate on already-mapped payload rows.
const IDENTITY_MAPPING: Record<string, string> = {
  schoolId: 'schoolId',
  firstName: 'firstName',
  lastName: 'lastName',
  course: 'course',
  yearLevel: 'yearLevel',
  section: 'section',
  department: 'department',
  campus: 'campus',
};

/** Headers used by the downloadable import template. */
export const STUDENT_IMPORT_COLUMNS = [
  { header: 'Student ID', field: 'schoolId', width: 18 },
  { header: 'First Name', field: 'firstName', width: 20 },
  { header: 'Last Name', field: 'lastName', width: 20 },
  { header: 'Course', field: 'course', width: 16 },
  { header: 'Year Level', field: 'yearLevel', width: 16 },
  { header: 'Section', field: 'section', width: 12 },
  { header: 'Department', field: 'department', width: 26 },
  { header: 'Campus', field: 'campus', width: 18 },
] as const;

/** Template worksheet order is intentional: the importer reads only sheet 1. */
const TEMPLATE_HEADER_FILL = 'FF14532D';

interface TemplateConfig {
  programs: string[];
  yearLevels: string[];
  sections: string[];
}

interface WorksheetWithValidations extends ExcelJS.Worksheet {
  dataValidations: {
    add(address: string, validation: ExcelJS.DataValidation): unknown;
  };
}

export class DataIntegrationService {
  /**
   * Loads the admin-managed lists used by the template dropdowns. Missing
   * configuration falls back to the built-in defaults so a fresh database
   * still produces a usable template.
   */
  private static async getTemplateConfig(): Promise<TemplateConfig> {
    let programs: string[] = [];
    let yearLevels: string[] = [];
    let sections: string[] = [];

    try {
      programs = await getActiveProgramCodes();
    } catch (error) {
      console.error('Could not load active programs for import template:', error);
    }

    try {
      const [levelRows, sectionRows] = await Promise.all([
        prisma.yearLevel.findMany({
          where: { isActive: true },
          select: { name: true },
          orderBy: { order: 'asc' },
        }),
        prisma.section.findMany({
          where: { isActive: true },
          select: { name: true },
          orderBy: { name: 'asc' },
        }),
      ]);
      yearLevels = levelRows.map((row) => row.name);
      sections = sectionRows.map((row) => row.name);
    } catch (error) {
      console.error('Could not load sections/year levels for import template:', error);
    }

    return {
      programs,
      yearLevels: yearLevels.length > 0 ? yearLevels : DEFAULT_YEAR_LEVELS.map((level) => level.name),
      sections: sections.length > 0 ? sections : DEFAULT_SECTIONS,
    };
  }

  /**
   * Builds the generic student-import workbook. The target semester is chosen
   * during upload, so the file deliberately carries no term-specific state.
   */
  static async buildStudentImportTemplate(): Promise<Buffer> {
    const config = await this.getTemplateConfig();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SAS Clearance System';
    workbook.created = new Date();

    const students = workbook.addWorksheet('Students', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    students.columns = STUDENT_IMPORT_COLUMNS.map((column) => ({
      header: column.header,
      key: column.field,
      width: column.width,
    }));

    const headerRow = students.getRow(1);
    headerRow.height = 24;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TEMPLATE_HEADER_FILL } };
      cell.alignment = { vertical: 'middle' };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      };
    });
    students.autoFilter = { from: 'A1', to: 'H1' };

    const instructions = workbook.addWorksheet('Instructions');
    instructions.columns = [{ width: 110 }];
    const instructionRows: Array<[string, boolean]> = [
      ['Student Data Import Template', true],
      ['', false],
      ['Your administrator selects the target semester when uploading this file.', false],
      ['One file targets one semester. To import another semester, use a separate file.', false],
      ['', false],
      ['Students sheet columns', true],
      ['Student ID — required, unique per row.', false],
      ['First Name — required.', false],
      ['Last Name — required.', false],
      ['Course — required; use a configured program code from the dropdown.', false],
      ['Year Level — optional; a blank value imports as "1st Year".', false],
      ['Section — optional; a blank value imports as "A". Unknown names are added to Settings.', false],
      ['Department — optional; a blank value imports as "General Academic".', false],
      ['Campus — single-campus deployment; every student is imported as "Mamburao".', false],
      ['', false],
      ['After import', true],
      ['New students start as PENDING_ID_VALIDATION until SAS validates their physical ID.', false],
      ['Re-importing updates profiles and the selected term\'s enrollment row without approving or un-enrolling students.', false],
    ];

    if (config.programs.length === 0 || config.yearLevels.length === 0 || config.sections.length === 0) {
      instructionRows.push(
        ['', false],
        ['Some dropdown values could not be generated. Program codes, year levels, and sections are admin-managed in Settings.', false]
      );
    }

    instructionRows.forEach(([text, bold]) => {
      const row = instructions.addRow([text]);
      row.getCell(1).font = { bold, size: bold ? 12 : 11 };
      row.getCell(1).alignment = { wrapText: true, vertical: 'top' };
    });

    const lists = workbook.addWorksheet('Lists', { state: 'hidden' });
    lists.columns = [{ width: 20 }, { width: 20 }, { width: 20 }];
    lists.addRow(['CourseCodes', 'YearLevels', 'Sections']);
    const listLength = Math.max(config.programs.length, config.yearLevels.length, config.sections.length);
    for (let index = 0; index < listLength; index++) {
      lists.addRow([config.programs[index] ?? '', config.yearLevels[index] ?? '', config.sections[index] ?? '']);
    }

    const studentsWithValidations = students as WorksheetWithValidations;
    const addListValidation = (targetColumn: string, listColumn: string, values: string[]) => {
      if (values.length === 0) return;
      studentsWithValidations.dataValidations.add(`${targetColumn}2:${targetColumn}1000`, {
        type: 'list',
        allowBlank: true,
        formulae: [`'Lists'!$${listColumn}$2:$${listColumn}$${values.length + 1}`],
        showErrorMessage: true,
        errorTitle: 'Invalid value',
        error: 'Choose a value from the dropdown list.',
      });
    };
    addListValidation('D', 'A', config.programs);
    addListValidation('E', 'B', config.yearLevels);
    addListValidation('F', 'C', config.sections);

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  /**
   * Fast, zero-dependency RFC-compliant CSV parser
   */
  static parseCsv(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
    const cleanText = csvText.replace(/^\uFEFF/, '').trim(); // Remove UTF-8 BOM
    if (!cleanText) return { headers: [], rows: [] };

    const lines: string[] = [];
    let currentLine = '';
    let inQuotes = false;

    for (let i = 0; i < cleanText.length; i++) {
      const char = cleanText[i];
      const nextChar = cleanText[i + 1];

      if (char === '"' && inQuotes && nextChar === '"') {
        currentLine += '"';
        i++;
      } else if (char === '"') {
        inQuotes = !inQuotes;
      } else if ((char === '\r' || char === '\n') && !inQuotes) {
        if (currentLine.trim()) {
          lines.push(currentLine);
        }
        currentLine = '';
        if (char === '\r' && nextChar === '\n') i++;
      } else {
        currentLine += char;
      }
    }
    if (currentLine.trim()) lines.push(currentLine);

    if (lines.length === 0) return { headers: [], rows: [] };

    const parseLine = (line: string): string[] => {
      const fields: string[] = [];
      let field = '';
      let inside = false;

      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          inside = !inside;
        } else if (c === ',' && !inside) {
          fields.push(field.trim());
          field = '';
        } else {
          field += c;
        }
      }
      fields.push(field.trim());
      return fields;
    };

    const headers = parseLine(lines[0]);
    const rows: Record<string, string>[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = parseLine(lines[i]);
      if (values.length === 0 || (values.length === 1 && !values[0])) continue;
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] || '';
      });
      rows.push(row);
    }

    return { headers, rows };
  }

  /**
   * Dispatches spreadsheet parsing based on file type. Supports XLSX (Excel
   * OOXML via ExcelJS) and CSV/TXT (plain text). Legacy BIFF .xls is not
   * readable by ExcelJS and is rejected upstream at the upload boundary.
   */
  static async parseSpreadsheet(
    buffer: Buffer,
    filename: string
  ): Promise<{ headers: string[]; rows: Record<string, string>[]; format: string }> {
    const name = (filename || '').toLowerCase();
    if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
      const rows = await this.parseExcel(buffer);
      return { headers: rows.length > 0 ? Object.keys(rows[0]) : [], rows, format: 'excel' };
    }

    // Default: treat as CSV / plain text
    const csvText = buffer.toString('utf-8');
    const parsed = this.parseCsv(csvText);
    return { headers: parsed.headers, rows: parsed.rows, format: 'csv' };
  }

  /**
   * Parses an Excel workbook buffer (XLSX OOXML only) into header-keyed row objects.
   * Uses the first worksheet and treats its first row as the header row.
   */
  static async parseExcel(buffer: Buffer): Promise<Record<string, string>[]> {
    const workbook = new ExcelJS.Workbook();
    type LoadInput = Parameters<typeof workbook.xlsx.load>[0];
    await workbook.xlsx.load(buffer as unknown as LoadInput);

    const worksheet = workbook.worksheets[0];
    if (!worksheet) return [];

    const rows: Record<string, string>[] = [];
    let headers: string[] = [];

    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      const values = (row.values as Array<unknown>).slice(1).map((v) =>
        String(v === null || v === undefined ? '' : v).trim()
      );

      if (rowNumber === 1) {
        headers = values;
        return;
      }

      const rowObj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        rowObj[h] = values[idx] || '';
      });
      // Skip fully empty rows
      if (Object.values(rowObj).some((v) => v !== '')) {
        rows.push(rowObj);
      }
    });

    return rows;
  }

  /**
   * Intelligently suggests column mapping to target schema fields
   */
  static suggestMapping(headers: string[]): Record<string, string> {
    const mapping: Record<string, string> = {};

    headers.forEach((header) => {
      const norm = header.toLowerCase().replace(/[^a-z0-9]/g, '');

      if (norm.includes('studentid') || norm.includes('schoolid') || norm.includes('idnumber') || norm === 'id') {
        mapping[header] = 'schoolId';
      } else if (norm.includes('firstname') || norm.includes('givenname') || norm === 'fname' || norm === 'first') {
        mapping[header] = 'firstName';
      } else if (norm.includes('lastname') || norm.includes('surname') || norm === 'lname' || norm === 'familyname' || norm === 'last') {
        mapping[header] = 'lastName';
      } else if (norm.includes('course') || norm.includes('program') || norm.includes('degree')) {
        mapping[header] = 'course';
      } else if (norm.includes('year') || norm.includes('yearlevel') || norm.includes('level')) {
        mapping[header] = 'yearLevel';
      } else if (norm.includes('section') || norm.includes('class')) {
        mapping[header] = 'section';
      } else if (norm.includes('department') || norm.includes('dept')) {
        mapping[header] = 'department';
      } else if (norm.includes('campus') || norm.includes('branch')) {
        mapping[header] = 'campus';
      }
    });

    return mapping;
  }

  /**
   * Normalizes program codes
   */
  static normalizeCourse(courseRaw: string): string {
    const raw = (courseRaw || '').trim().toUpperCase();
    if (raw.includes('IT') || raw.includes('INFORMATION TECH')) return 'BSIT';
    if (raw.includes('BEED') || raw.includes('ELEMENTARY') || raw.includes('EDUCATION')) return 'BEEd';
    if (raw.includes('OM') || raw.includes('OPERATIONS')) return 'BSBA-OM';
    if (raw.includes('FM') || raw.includes('FINANCIAL')) return 'BSBA-FM';
    if (raw.includes('OA') || raw.includes('OFFICE')) return 'BSOA';
    return raw;
  }

  /**
   * Returns true when the raw course value maps to a configured program code.
   * `knownCodes` comes from Settings so newly added programs import correctly.
   */
  static isKnownCourse(courseRaw: string, knownCodes: string[]): boolean {
    const normalized = this.normalizeCourse(courseRaw);
    return programCodeInList(normalized, knownCodes);
  }

/**
     * Cleans a name string: lowercase, strips punctuation/special chars, normalizes spaces.
     */
    static cleanName(name: string): string {
      return (name || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    }

  /**
   * Computes normalized full name for fuzzy matching and alias tracking.
   */
  static computeNormalizedName(firstName: string, lastName: string): string {
    return this.cleanName(`${firstName} ${lastName}`);
  }

  /**
   * Updates a student's alias list with a previous name if it differs from current.
   * Returns the updated alias list as a JSON array.
   */
  static updateAliasList(existingAliases: unknown | null, previousName: string, currentName: string): string[] {
    const aliases = Array.isArray(existingAliases) ? [...existingAliases] : [];
    if (previousName && previousName !== currentName) {
      const normalizedPrev = this.cleanName(previousName);
      const normalizedCurr = this.cleanName(currentName);
      if (normalizedPrev !== normalizedCurr && !aliases.some(a => this.cleanName(String(a)) === normalizedPrev)) {
        aliases.unshift(previousName);
      }
    }
    return aliases.slice(0, 10); // Cap at 10 aliases
  }

  /**
   * Appends a name to a student's alias list without changing the canonical
   * profile name. Used by the "Keep Both as Alias" discrepancy resolution.
   */
  static addAlias(existingAliases: unknown | null, aliasName: string): string[] {
    const aliases = Array.isArray(existingAliases) ? [...existingAliases] : [];
    const normalized = this.cleanName(aliasName);
    if (normalized && !aliases.some(a => this.cleanName(String(a)) === normalized)) {
      aliases.unshift(aliasName);
    }
    return aliases.slice(0, 10); // Cap at 10 aliases
  }

  /**
   * Computes bigram-based Dice similarity score between two normalized names (0.0 to 1.0).
   */
  static computeNameSimilarity(nameA: string, nameB: string): number {
    const s1 = this.cleanName(nameA);
    const s2 = this.cleanName(nameB);

    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1.0;
    if (s1.length < 2 || s2.length < 2) return s1 === s2 ? 1.0 : 0.0;

    const getBigrams = (str: string) => {
      const bigrams = new Map<string, number>();
      for (let i = 0; i < str.length - 1; i++) {
        const bg = str.substring(i, i + 2);
        bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
      }
      return bigrams;
    };

    const b1 = getBigrams(s1);
    const b2 = getBigrams(s2);

    let intersection = 0;
    for (const [bg, count1] of b1.entries()) {
      const count2 = b2.get(bg) || 0;
      intersection += Math.min(count1, count2);
    }

    const totalBigrams = (s1.length - 1) + (s2.length - 1);
    return totalBigrams > 0 ? (2.0 * intersection) / totalBigrams : 0;
  }

  /**
   * Pre-flight Validation with DB Duplicate and Name Discrepancy Detection
   */
  static async validateRecords(
    rawRows: Record<string, string>[],
    mapping: Record<string, string>
  ): Promise<ValidationResult> {
    // Invert mapping: targetField -> headerName
    const targetToHeader: Record<string, string> = {};
    Object.entries(mapping).forEach(([header, target]) => {
      targetToHeader[target] = header;
    });

    const seenIdsInFile = new Set<string>();
    const allSchoolIds: string[] = [];
    const knownProgramCodes = await getActiveProgramCodes();

    const mappedItems = rawRows.map((row, index) => {
      const schoolId = (row[targetToHeader['schoolId']] || '').trim();
      const firstName = (row[targetToHeader['firstName']] || '').trim();
      const lastName = (row[targetToHeader['lastName']] || '').trim();
      const course = this.normalizeCourse(row[targetToHeader['course']] || '');
      const yearLevel = (row[targetToHeader['yearLevel']] || '1st Year').trim();
      // Sections are normalized to the same uppercase form Settings uses so
      // imported students match the configured section list.
      const section = (row[targetToHeader['section']] || 'A').trim().toUpperCase();
      const department = (row[targetToHeader['department']] || 'General Academic').trim();
      // The university operates a single campus in this deployment. Ignore any
      // campus column in the uploaded file so all students stay on Mamburao.
      const campus = 'Mamburao';

      if (schoolId) allSchoolIds.push(schoolId);

      return {
        rowNumber: index + 2, // 1-indexed including header row
        schoolId,
        firstName,
        lastName,
        course,
        yearLevel,
        section,
        department,
        campus,
      };
    });

    // Check existing records and profiles in Neon Postgres database
    const existingUsers = await prisma.user.findMany({
      where: {
        loginId: { in: allSchoolIds },
      },
      select: {
        loginId: true,
        profile: {
          select: {
            firstName: true,
            lastName: true,
            normalizedName: true,
            aliasList: true,
          },
        },
      },
    });
    const existingMap = new Map(
      existingUsers.map((u) => [
        u.loginId,
        {
          name: u.profile ? `${u.profile.firstName || ''} ${u.profile.lastName || ''}`.trim() : '',
          normalizedName: u.profile?.normalizedName ?? '',
          aliases: Array.isArray(u.profile?.aliasList) ? (u.profile.aliasList as string[]) : [],
        },
      ])
    );

    const records: ValidationItem[] = [];
    let validCount = 0;
    let duplicateCount = 0;
    let existingCount = 0;

    for (const item of mappedItems) {
      const errors: string[] = [];
      let isDuplicateInFile = false;
      let isExistingInDb = false;
      let nameMatches: boolean | undefined;
      let hasNameDiscrepancy = false;
      let dbExistingName: string | undefined = undefined;
      let nameSimilarityScore: number | undefined = undefined;

      if (!item.schoolId) {
        errors.push('Missing Student Number');
      } else if (seenIdsInFile.has(item.schoolId)) {
        isDuplicateInFile = true;
        duplicateCount++;
        errors.push('Duplicate ID found within the uploaded file');
      } else {
        seenIdsInFile.add(item.schoolId);
      }

      if (item.schoolId && existingMap.has(item.schoolId)) {
        isExistingInDb = true;
        existingCount++;

        const existing = existingMap.get(item.schoolId)!;
        if (existing.name) {
          dbExistingName = existing.name;
          const incomingFullName = `${item.firstName} ${item.lastName}`.trim();
          nameSimilarityScore = Number(this.computeNameSimilarity(incomingFullName, existing.name).toFixed(2));

          // Existing student + matching name: valid row, will layer/update in place.
          // Existing student + differing name: block as a discrepancy (names don't
          // change) UNLESS the incoming name matches a previously recorded alias
          // (or the normalized profile name) — an alias was already endorsed via
          // the "Keep Both as Alias" quick action, so re-imports of the same
          // roster must not re-flag it.
          const incomingNorm = this.cleanName(incomingFullName);
          const matchesCurrent = incomingNorm === this.cleanName(existing.name);
          const matchesNormalized = !!existing.normalizedName && incomingNorm === this.cleanName(existing.normalizedName);
          const matchesAlias = existing.aliases.some((a) => this.cleanName(String(a)) === incomingNorm);
          if (matchesCurrent || matchesNormalized || matchesAlias) {
            nameMatches = true;
          } else {
            hasNameDiscrepancy = true;
            errors.push(`Name mismatch: database has "${existing.name}" but the file says "${incomingFullName}"`);
          }
        }
      }

      if (!item.firstName) errors.push('Missing First Name');
      if (!item.lastName) errors.push('Missing Last Name');
      if (!item.course) errors.push('Missing Academic Program');
      else if (!this.isKnownCourse(item.course, knownProgramCodes)) errors.push(`Unrecognized academic program: ${item.course}`);

      const isValid = errors.length === 0;
      if (isValid) validCount++;

      records.push({
        ...item,
        isValid,
        errors,
        isDuplicateInFile,
        isExistingInDb,
        nameMatches,
        hasNameDiscrepancy,
        dbExistingName,
        nameSimilarityScore,
      });
    }

    return {
      totalRecords: rawRows.length,
      validCount,
      errorCount: rawRows.length - validCount,
      duplicateCount,
      existingCount,
      records,
    };
  }

  /**
   * Server-side re-validation of client-sent payload rows before import.
   *
   * Runs the same per-row checks as `/validate` (missing fields, unrecognized
   * course, within-payload duplicates, and rows whose loginId already exists in
   * the DB) so stale or tampered payloads are rejected with a structured 400
   * instead of aborting the transaction mid-way with a 500.
   *
   * Non-object / null items are tolerated and reported as missing-field errors
   * rather than crashing the route.
   */
  static async revalidateRecords(records: unknown[]): Promise<{
    allValid: boolean;
    invalidCount: number;
    invalidRecords: ImportValidationIssue[];
    records: ValidationItem[];
  }> {
    const rows: Record<string, string>[] = records.map((r) => {
      if (!r || typeof r !== 'object' || Array.isArray(r)) return {};
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(r as Record<string, unknown>)) {
        clean[k] = typeof v === 'string' ? v : String(v ?? '');
      }
      return clean;
    });

    const result = await this.validateRecords(rows, IDENTITY_MAPPING);
    const invalidRecords: ImportValidationIssue[] = [];
    result.records.forEach((r, idx) => {
      if (!r.isValid) invalidRecords.push({ index: idx, schoolId: r.schoolId, errors: r.errors });
    });

    return {
      allValid: invalidRecords.length === 0,
      invalidCount: invalidRecords.length,
      invalidRecords,
      records: result.records,
    };
  }

  /**
   * Atomic Transactional Batch Import Execution.
   *
   * Re-validates (and normalizes) the client-sent payload first; invalid rows
   * raise ImportValidationError before any DB write. Then splits the valid
   * rows into two buckets:
   *   - NEW  -> brand-new students (not currently in the DB): user + profile
   *             created, requirements synced.
   *   - KNOWN-> existing students whose name matches the DB: profile fields
   *             layered/updated in place (no duplicate user), requirements
   *             re-synced in case the course changed.
   *
   * Writes use bulk createMany for the new bucket and targeted updates for the
   * known bucket so the transaction stays well under Prisma's 5s interactive
   * timeout.
   */
  static async executeBatchImport(
    validRecords: unknown[],
    metadata: {
      fileName: string;
      actorId?: string;
      term: { id: string; academicYear: string; term: string };
    },
    resolutions: NameResolution[] = []
  ): Promise<{ importedCount: number; updatedCount: number; flaggedCount: number; message: string }> {
    const check = await this.revalidateRecords(validRecords);

    // Apply the admin's per-row name-discrepancy decisions:
    //   - UPDATE_PROFILE_NAME / KEEP_BOTH_AS_ALIAS -> row becomes importable (the
    //     matching action is applied to the profile inside the transaction).
    //   - FLAG_FOR_SAS_REVIEW -> row is excluded from the import but does NOT
    //     block it; it is surfaced as flaggedCount and audited.
    const resolutionsBySchoolId = new Map(resolutions.map((r) => [r.schoolId, r.action]));
    const flaggedBySchoolId = new Map(
      resolutions.filter((r) => r.action === 'FLAG_FOR_SAS_REVIEW').map((r) => [r.schoolId, r])
    );

    check.records.forEach((rec) => {
      if (!rec.isValid && rec.hasNameDiscrepancy) {
        const action = resolutionsBySchoolId.get(rec.schoolId);
        if (action === 'UPDATE_PROFILE_NAME' || action === 'KEEP_BOTH_AS_ALIAS') {
          rec.errors = rec.errors.filter((e) => !e.startsWith('Name mismatch:'));
          rec.isValid = rec.errors.length === 0;
        }
      }
    });

    const blocking = check.records
      .map((r, idx) => ({ r, idx }))
      .filter(({ r }) => !r.isValid && !(r.hasNameDiscrepancy && flaggedBySchoolId.has(r.schoolId)));
    if (blocking.length > 0) {
      throw new ImportValidationError(
        blocking.length,
        blocking.map(({ r, idx }) => ({ index: idx, schoolId: r.schoolId, errors: r.errors }))
      );
    }

    // Only importable rows (valid after resolution) reach the database. Flagged
    // rows stay out entirely.
    const importable = check.records.filter((r) => r.isValid);
    const sanitized = importable.map((r) => ({
      rowNumber: r.rowNumber,
      schoolId: r.schoolId,
      firstName: r.firstName,
      lastName: r.lastName,
      course: r.course,
      yearLevel: r.yearLevel,
      section: r.section,
      department: r.department,
      campus: r.campus,
    }));

    const newRecords = sanitized.filter((r) => !importable.some((v) => v.schoolId === r.schoolId && v.isExistingInDb));
    const knownRecords = sanitized.filter((r) => !newRecords.includes(r));

    const flaggedCount = resolutions.filter((r) => r.action === 'FLAG_FOR_SAS_REVIEW').length;

    // Per-row action, snapshotted into import_batches so the report page can
    // reconstruct exactly what the uploaded file contained at import time.
    const batchRows = sanitized.map((r) => ({
      rowNumber: r.rowNumber,
      schoolId: r.schoolId,
      firstName: r.firstName,
      lastName: r.lastName,
      course: r.course,
      yearLevel: r.yearLevel,
      section: r.section,
      department: r.department,
      campus: r.campus,
      action: knownRecords.includes(r) ? 'UPDATED' : 'CREATED',
    }));

    const term = metadata.term;
    const termLabel = `${term.academicYear} ${term.term}`;

    // Sections present in the uploaded file become selectable in Settings,
    // student forms, and the roster filter. Unknown ones are registered here
    // (inside the transaction, so a failed import leaves nothing behind).
    const fileSections = [
      ...new Set(
        sanitized
          .map((r) => r.section.trim().toUpperCase())
          .filter((name) => name.length > 0 && name.length <= 16)
      ),
    ];
    let registeredSectionCount = 0;

    const result = await prisma.$transaction(
      async (tx) => {
        if (fileSections.length > 0) {
          const createdSections = await tx.section.createMany({
            data: fileSections.map((name) => ({ name })),
            skipDuplicates: true,
          });
          registeredSectionCount = createdSections.count;
        }

        let created = 0;
        const enrollmentRows: Array<{
          studentId: string;
          course: string;
          yearLevel: string;
          section: string;
        }> = [];
        const courseChanges: Array<{ studentId: string; oldCourse: string | null; newCourse: string }> = [];
        let staleMembershipsRemoved = 0;

        if (newRecords.length > 0) {
          // 1) Bulk insert users (one statement)
          const defaultStudentPasswordHash = hashPassword('password123');
          await tx.user.createMany({
            data: newRecords.map((r) => ({
              loginId: r.schoolId,
              passwordHash: defaultStudentPasswordHash,
              mustChangePassword: true,
              role: UserRole.STUDENT,
            })),
          });

          // 2) Fetch the created users to obtain their UUIDs
          const users = await tx.user.findMany({
            where: { loginId: { in: newRecords.map((r) => r.schoolId) } },
          });

           // 3) Bulk insert profiles (one statement)
           await tx.profile.createMany({
             data: users.map((u) => {
               const rec = newRecords.find((r) => r.schoolId === u.loginId)!;
               return {
                 userId: u.id,
                schoolId: rec.schoolId,
                firstName: rec.firstName,
                lastName: rec.lastName,
                course: rec.course,
                yearLevel: rec.yearLevel,
                section: rec.section,
                department: rec.department,
                campus: rec.campus,
                status: StudentStatus.ACTIVE,
                normalizedName: this.computeNormalizedName(rec.firstName, rec.lastName),
                aliasList: [],
                academicHistory: [
                  {
                    academicYear: term.academicYear,
                    semester:
                      term.term === 'FIRST_SEMESTER'
                        ? '1st Semester'
                        : term.term === 'SECOND_SEMESTER'
                          ? '2nd Semester'
                          : 'Summer',
                    yearLevel: rec.yearLevel,
                    section: rec.section,
                    department: rec.department,
                    course: rec.course,
                  },
                ],
              };
            }),
          });          {
            // One enrollment row per student per imported term. It starts as
            // PENDING_ID_VALIDATION; SAS must validate the physical ID before
            // the student becomes officially enrolled for the term.
            enrollmentRows.push(
              ...users.map((u) => {
                const rec = newRecords.find((r) => r.schoolId === u.loginId)!;
                return {
                  studentId: u.id,
                  course: rec.course,
                  yearLevel: rec.yearLevel,
                  section: rec.section,
                };
              })
            );
          }

          // New students start PENDING_ID_VALIDATION. Requirements and default
          // organizations are created only when SAS validates their physical ID
          // for this term.
          created = users.length;
        }

        // 5) Layer/update existing students in place. course/year/section/
        // department/campus are overwritten with the file's current values;
        // academicHistory gains a snapshot of this term. When the file's name
        // differs from the DB record it was resolved by the admin before import:
        //   UPDATE_PROFILE_NAME  -> profile takes the file's name (old name
        //                           recorded as an alias), normalizedName recomputed.
        //   KEEP_BOTH_AS_ALIAS   -> profile keeps its name; the file's name is
        //                           recorded as an alias.
        let updated = 0;
        const resolutionAudits: Array<{
          action: 'NAME_DISCREPANCY_RESOLVED';
          schoolId: string;
          resolutionAction: NameResolutionAction;
          previousName?: string;
          newName?: string;
        }> = [];
        if (knownRecords.length > 0) {
          const knownUsers = await tx.user.findMany({
            where: { loginId: { in: knownRecords.map((r) => r.schoolId) } },
            select: { id: true, loginId: true, profile: { select: { id: true, firstName: true, lastName: true, aliasList: true, course: true } } },
          });

          // Re-importing a file must not silently approve a pending student or
          // re-enroll a student SAS explicitly marked not enrolled for this term.
          const existingEnrollments = await tx.enrollmentRecord.findMany({
            where: {
              termId: term.id,
              studentId: { in: knownUsers.map((u) => u.id) },
            },
            select: { studentId: true, approvalStatus: true },
          });
          const excludedStudentIds = new Set(
            existingEnrollments
              .filter((row) => row.approvalStatus === EnrollmentApprovalStatus.NOT_ENROLLED)
              .map((row) => row.studentId)
          );
          const approvedStudentIds = new Set(
            existingEnrollments
              .filter((row) => row.approvalStatus === EnrollmentApprovalStatus.APPROVED)
              .map((row) => row.studentId)
          );
          const approvedKnownUsers = knownUsers.filter(
            (u) => approvedStudentIds.has(u.id) && !excludedStudentIds.has(u.id)
          );

          for (const u of knownUsers) {
            const rec = knownRecords.find((r) => r.schoolId === u.loginId)!;
            if (!excludedStudentIds.has(u.id) && u.profile?.course && u.profile.course !== rec.course) {
              courseChanges.push({ studentId: u.id, oldCourse: u.profile.course, newCourse: rec.course });
            }
            enrollmentRows.push({
              studentId: u.id,
              course: rec.course,
              yearLevel: rec.yearLevel,
              section: rec.section,
            });
            const existing = await tx.profile.findUnique({
              where: { userId: u.id },
              select: { academicHistory: true, firstName: true, lastName: true, aliasList: true },
            });
            const history = Array.isArray(existing?.academicHistory)
              ? (existing?.academicHistory as Array<Record<string, unknown>>)
              : [];
            const snapshot = {
              academicYear: term.academicYear,
              semester:
                term.term === 'FIRST_SEMESTER'
                  ? '1st Semester'
                  : term.term === 'SECOND_SEMESTER'
                    ? '2nd Semester'
                    : 'Summer',
              yearLevel: rec.yearLevel,
              section: rec.section,
              department: rec.department,
              course: rec.course,
            };
            const previousName = `${existing?.firstName || ''} ${existing?.lastName || ''}`.trim();
            const currentName = `${rec.firstName} ${rec.lastName}`.trim();
            const namesDiffer = !!previousName && previousName !== currentName;
            const resolutionAction = resolutionsBySchoolId.get(u.loginId);

            const data: Prisma.ProfileUpdateInput = {
              course: rec.course,
              yearLevel: rec.yearLevel,
              section: rec.section,
              department: rec.department,
              campus: rec.campus,
              academicHistory: [...history, snapshot] as Prisma.InputJsonValue,
            };

            if (namesDiffer && resolutionAction === 'UPDATE_PROFILE_NAME') {
              data.firstName = rec.firstName;
              data.lastName = rec.lastName;
              data.normalizedName = this.computeNormalizedName(rec.firstName, rec.lastName);
              data.aliasList = this.updateAliasList(existing?.aliasList, previousName, currentName) as Prisma.InputJsonValue;
              resolutionAudits.push({
                action: 'NAME_DISCREPANCY_RESOLVED',
                schoolId: u.loginId,
                resolutionAction: 'UPDATE_PROFILE_NAME',
                previousName,
                newName: currentName,
              });
            } else if (namesDiffer && resolutionAction === 'KEEP_BOTH_AS_ALIAS') {
              data.aliasList = this.addAlias(existing?.aliasList, currentName) as Prisma.InputJsonValue;
              resolutionAudits.push({
                action: 'NAME_DISCREPANCY_RESOLVED',
                schoolId: u.loginId,
                resolutionAction: 'KEEP_BOTH_AS_ALIAS',
                previousName,
                newName: currentName,
              });
            } else {
              data.normalizedName = this.computeNormalizedName(rec.firstName, rec.lastName);
            }

            await tx.profile.update({ where: { userId: u.id }, data });
            updated++;
          }

          // A course change replaces the old course's default orgs. Remove the
          // old-only defaults before syncing the new course's defaults so a
          // student never keeps both (e.g. BSIT -> BEEd drops PADC, keeps SSG).
          staleMembershipsRemoved = await RuleEngineService.removeStaleOrgMembershipsBatch(
            courseChanges,
            tx
          );

          await RuleEngineService.syncStudentRequirementsBatch(
            approvedKnownUsers.map((u) => {
              const rec = knownRecords.find((r) => r.schoolId === u.loginId)!;
              return { studentId: u.id, course: rec.course };
            }),
            term.id,
            tx
          );
          await RuleEngineService.syncDefaultOrgMembershipsBatch(
            approvedKnownUsers.map((u) => {
              const rec = knownRecords.find((r) => r.schoolId === u.loginId)!;
              return { studentId: u.id, course: rec.course };
            }),
            term.id,
            tx
          );
        }

        // 5a) Upsert this term's enrollment rows after profiles/requirements have
        // been written. Existing rows keep their enrollment decision, type, and
        // units; only the student-list fields follow the imported file.
        if (enrollmentRows.length > 0) {
          for (const row of enrollmentRows) {
            await tx.enrollmentRecord.upsert({
              where: { studentId_termId: { studentId: row.studentId, termId: term.id } },
              create: {
                studentId: row.studentId,
                termId: term.id,
                course: row.course,
                yearLevel: row.yearLevel,
                section: row.section,
                isEnrolled: false,
                approvalStatus: EnrollmentApprovalStatus.PENDING_ID_VALIDATION,
                statusReason: 'Pending physical ID validation at the SAS office.',
                source: 'IMPORT',
                decidedById: metadata.actorId ?? null,
                decidedAt: new Date(),
              },
              update: {
                course: row.course,
                yearLevel: row.yearLevel,
                section: row.section,
              },
            });
          }
        }

        // 5b) Audit every name-discrepancy decision so the SAS office has a
        // full trail of who resolved (or flagged) what.
        for (const audit of resolutionAudits) {
          await tx.auditLog.create({
            data: {
              actorId: metadata.actorId,
              action: audit.action,
              targetEntity: 'Profile',
              payloadDelta: {
                schoolId: audit.schoolId,
                resolutionAction: audit.resolutionAction,
                previousName: audit.previousName,
                newName: audit.newName,
              },
            },
          });
        }
        for (const [schoolId, flag] of flaggedBySchoolId) {
          await tx.auditLog.create({
            data: {
              actorId: metadata.actorId,
              action: 'NAME_DISCREPANCY_FLAGGED',
              targetEntity: 'Profile',
              payloadDelta: {
                schoolId,
                dbExistingName: flag.dbExistingName,
                incomingName: flag.incomingName,
              },
            },
          });
        }

        // 6) Record Audit Log
        await tx.auditLog.create({
          data: {
            actorId: metadata.actorId,
            action: 'DATA_IMPORT_BATCH',
            targetEntity: 'User',
            payloadDelta: {
              fileName: metadata.fileName,
              importedCount: created,
              updatedCount: updated,
              staleMembershipsRemoved,
              termId: term.id,
              term: termLabel,
            },
          },
        });

        // 7) Snapshot the exact file contents (sanitized rows + per-row action)
        // into import_batches so Type A (Imported File Content) on the report
        // page can later show what this file contained.
        const batch = await tx.importBatch.create({
          data: {
            fileName: metadata.fileName,
            term: termLabel,
            rows: batchRows as Prisma.InputJsonValue,
            createdCount: created,
            updatedCount: updated,
            actorId: metadata.actorId,
          },
        });

        return { created, updated, batchId: batch.id };
      },
      { timeout: 60_000 }
    );

    // 8) Successful imports automatically land in the Organization Archive as a
    // PENDING 'Data Import' document (SAS origin) so the reports page can show
    // them next to organization uploads. Verification marks them official.
    // Archive publication is best-effort: a storage hiccup must not lose the
    // student records that were already committed.
    await (async () => {
      if (!metadata.actorId) {
        console.warn('Skipping archive publish for import batch: no actor id');
        return;
      }
      try {
        const batch = await prisma.importBatch.findUnique({ where: { id: result.batchId } });
        if (!batch) return;
        await publishImportBatchToArchive(batch, metadata.actorId);
      } catch (error) {
        console.error('Auto-publish of import batch to the archive failed (import itself succeeded):', error);
      }
    })();

    const parts: string[] = [];
    if (result.created > 0) parts.push(`${result.created} new student(s) created`);
    if (result.updated > 0) parts.push(`${result.updated} existing student(s) updated`);
    if (flaggedCount > 0) parts.push(`${flaggedCount} name mismatch(es) flagged for SAS review`);
    if (registeredSectionCount > 0) parts.push(`${registeredSectionCount} new section(s) added to Settings`);
    return {
      importedCount: result.created,
      updatedCount: result.updated,
      flaggedCount,
      message: parts.length > 0 ? `Successfully ${parts.join(' and ')}.` : 'No records to import.',
    };
  }
}

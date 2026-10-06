import { describe, it, expect } from 'vitest';
import { RuleEngineService, KNOWN_COURSES } from '../services/ruleEngine.service.js';
import {
  deriveNextTerm,
  computeTermDates,
  TERM_SCHEDULE,
} from '../services/termScheduler.service.js';
import { SemesterTerm } from '@prisma/client';

describe('Unit Testing: Rule Engine & Academic Logic', () => {
  describe('RuleEngineService - Course Recognition & Requirement Mapping', () => {
    it('recognizes all standard OMSC academic degree programs', () => {
      expect(RuleEngineService.isKnownCourse('BSIT')).toBe(true);
      expect(RuleEngineService.isKnownCourse('BEEd')).toBe(true);
      expect(RuleEngineService.isKnownCourse('BSBA-OM')).toBe(true);
      expect(RuleEngineService.isKnownCourse('BSBA-FM')).toBe(true);
      expect(RuleEngineService.isKnownCourse('BSOA')).toBe(true);
      expect(RuleEngineService.isKnownCourse('UNKNOWN_DEGREE')).toBe(false);
      expect(KNOWN_COURSES).toContain('BSIT');
    });

    it('returns administrative requirement codes for any course', () => {
      const bsitCodes = RuleEngineService.getRequiredCodesForCourse('BSIT');
      expect(bsitCodes).toContain('req_valid_id');
      expect(bsitCodes).toContain('req_class_slip');
      expect(bsitCodes).toContain('req_handbook');
      expect(bsitCodes).toContain('req_email_receipt');
      expect(bsitCodes).toContain('req_guidance');
      expect(bsitCodes).toContain('req_admission');
      expect(bsitCodes).toContain('req_medical');
      expect(bsitCodes).toContain('req_library');
      expect(bsitCodes).toContain('req_org_slip');
      expect(bsitCodes).toContain('req_ssg');
    });

    it('maps specific department requirement codes according to course curriculum', () => {
      const bsitCodes = RuleEngineService.getRequiredCodesForCourse('BSIT');
      expect(bsitCodes).toContain('req_padc');
      expect(bsitCodes).toContain('req_it_club');
      expect(bsitCodes).not.toContain('req_ymo');

      const beedCodes = RuleEngineService.getRequiredCodesForCourse('BEEd');
      expect(beedCodes).toContain('req_ymo');
      expect(beedCodes).toContain('req_edu_club');
      expect(beedCodes).not.toContain('req_padc');

      const bsoaCodes = RuleEngineService.getRequiredCodesForCourse('BSOA');
      expect(bsoaCodes).toContain('req_oeas');
      expect(bsoaCodes).not.toContain('req_it_club');
    });

    it('falls back to administrative codes when given an undefined or unknown course', () => {
      const fallbackCodes = RuleEngineService.getRequiredCodesForCourse('NON_EXISTENT');
      expect(fallbackCodes.length).toBe(10);
      expect(fallbackCodes).toContain('req_valid_id');
    });
  });

  describe('TermSchedulerService - Academic Cycle & Calendar Dates', () => {
    it('transitions correctly between semesters within the same academic year', () => {
      const nextFromFirst = deriveNextTerm('2025-2026', SemesterTerm.FIRST_SEMESTER);
      expect(nextFromFirst.academicYear).toBe('2025-2026');
      expect(nextFromFirst.term).toBe(SemesterTerm.SECOND_SEMESTER);

      const nextFromSecond = deriveNextTerm('2025-2026', SemesterTerm.SECOND_SEMESTER);
      expect(nextFromSecond.academicYear).toBe('2025-2026');
      expect(nextFromSecond.term).toBe(SemesterTerm.SUMMER);
    });

    it('advances the academic year label when rolling over from Summer to First Semester', () => {
      const nextFromSummer = deriveNextTerm('2025-2026', SemesterTerm.SUMMER);
      expect(nextFromSummer.academicYear).toBe('2026-2027');
      expect(nextFromSummer.term).toBe(SemesterTerm.FIRST_SEMESTER);
    });

    it('computes accurate UTC boundary dates for each academic term type', () => {
      const firstDates = computeTermDates('2025-2026', SemesterTerm.FIRST_SEMESTER);
      expect(firstDates.startDate.getUTCFullYear()).toBe(2025);
      expect(firstDates.startDate.getUTCMonth() + 1).toBe(TERM_SCHEDULE[SemesterTerm.FIRST_SEMESTER].startMonth);
      expect(firstDates.endDate.getUTCMonth() + 1).toBe(TERM_SCHEDULE[SemesterTerm.FIRST_SEMESTER].endMonth);

      const secondDates = computeTermDates('2025-2026', SemesterTerm.SECOND_SEMESTER);
      expect(secondDates.startDate.getUTCFullYear()).toBe(2026);
      expect(secondDates.startDate.getUTCMonth() + 1).toBe(1);

      const summerDates = computeTermDates('2025-2026', SemesterTerm.SUMMER);
      expect(summerDates.startDate.getUTCFullYear()).toBe(2026);
      expect(summerDates.startDate.getUTCMonth() + 1).toBe(5);
      expect(summerDates.endDate.getUTCMonth() + 1).toBe(7);
    });
  });
});

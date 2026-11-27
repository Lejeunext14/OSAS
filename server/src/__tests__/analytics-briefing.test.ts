import { describe, it, expect } from 'vitest';
import {
  buildSimpleExplanation,
  type ProgramAnalyticsItem,
  type YearLevelAnalyticsItem,
  type SimpleExplanationInput,
} from '../services/reports.service.js';

const dept = (
  department: string,
  totalStudents: number,
  clearedStudents: number,
  inProgressStudents = 0,
): ProgramAnalyticsItem => {
  const pct = totalStudents > 0 ? Math.round((clearedStudents / totalStudents) * 100) : 0;
  return {
    program: department,
    totalStudents,
    clearedStudents,
    inProgressStudents,
    notClearedStudents: totalStudents - clearedStudents - inProgressStudents,
    clearanceRate: `${pct}%`,
    percentage: pct,
    totalRequirements: totalStudents,
    clearedRequirements: clearedStudents,
  };
};

const year = (
  yearLevel: string,
  totalStudents: number,
  clearedStudents: number,
  inProgressStudents = 0,
): YearLevelAnalyticsItem => {
  const pct = totalStudents > 0 ? Math.round((clearedStudents / totalStudents) * 100) : 0;
  return {
    yearLevel,
    totalStudents,
    clearedStudents,
    inProgressStudents,
    notClearedStudents: totalStudents - clearedStudents - inProgressStudents,
    clearanceRate: `${pct}%`,
    percentage: pct,
    totalRequirements: totalStudents,
    clearedRequirements: clearedStudents,
  };
};

const input = (overrides: Partial<SimpleExplanationInput>): SimpleExplanationInput => ({
  totalStudents: 0,
  fullyClearedStudents: 0,
  inProgressStudents: 0,
  notClearedStudents: 0,
  overallStudentPct: 0,
  topProgram: null,
  lowestProgram: null,
  topYear: null,
  lowestYear: null,
  ...overrides,
});

describe('buildSimpleExplanation', () => {
  it('describes an empty roster without pretending there is progress', () => {
    const copy = buildSimpleExplanation(input({}));

    expect(copy.headline).toBe('No students are enrolled for this term yet.');
    expect(copy.statusDescription).toContain('Once students are enrolled');
    expect(copy.topProgram).toMatch(/^No (program|department) data available\.$/);
    expect(copy.topYearLevel).toBe('No year level data available.');
  });

  it('reads naturally when nobody has cleared yet', () => {
    const copy = buildSimpleExplanation(
      input({
        totalStudents: 40,
        notClearedStudents: 40,
        topProgram: dept('BSIT', 20, 0),
        lowestProgram: dept('BEEd', 13, 0),
        topYear: year('1st Year', 28, 0),
        lowestYear: year('4th Year', 4, 0),
      }),
    );

    expect(copy.headline).toBe(
      'Clearance is just starting: 40 students have not finished any requirement yet.',
    );
    expect(copy.statusDescription).toBe(
      'Nothing has been submitted yet — all 40 students still have every requirement to complete.',
    );
    expect(copy.topProgram).toMatch(
      /^No (program|department) has cleared a student yet; BSIT has the largest group to work through \(20 students\)\.$/,
    );
    expect(copy.topYearLevel).toBe(
      'No year level has a cleared student yet; 1st Year has the largest group to work through (28 students).',
    );
    expect(copy.actionRecommendations).toContain(
      'Send a reminder to the 40 students who have not submitted any clearance document yet.',
    );
  });

  it('uses singular verbs for a single cleared student and counts each bucket', () => {
    const copy = buildSimpleExplanation(
      input({
        totalStudents: 19,
        fullyClearedStudents: 1,
        inProgressStudents: 6,
        notClearedStudents: 12,
        overallStudentPct: 5,
        topProgram: dept('BSIT', 20, 1),
        lowestProgram: dept('BEEd', 13, 0),
        topYear: year('4th Year', 4, 1),
        lowestYear: year('1st Year', 28, 0),
      }),
    );

    expect(copy.headline).toBe('1 of 19 students (5%) has finished every clearance requirement.');
    expect(copy.statusDescription).toBe(
      '6 students are partway through with some requirements verified, and 12 students have not submitted anything yet.',
    );
    expect(copy.topProgram).toBe('BSIT leads with 5% of its students fully cleared (1 of 20).');
    expect(copy.topYearLevel).toBe('4th Year is furthest along at 25% cleared (1 of 4 students).');
    expect(copy.lowestProgram).toBe(
      'BEEd has the most work left: 0% cleared, with 13 students still to finish.',
    );
  });

  it('celebrates a fully cleared roster and stops nagging', () => {
    const copy = buildSimpleExplanation(
      input({
        totalStudents: 5,
        fullyClearedStudents: 5,
        overallStudentPct: 100,
        topProgram: dept('BSIT', 5, 5),
      }),
    );

    expect(copy.headline).toBe(
      'Clearance is complete: all 5 students have finished every requirement this semester.',
    );
    expect(copy.statusDescription).toBe(
      'Nothing is pending — every student on this roster is fully cleared.',
    );
    expect(copy.actionRecommendations).toEqual([
      'Everyone is on track — keep the regular monitoring schedule.',
    ]);
  });

  it('keeps the singular grammar for a one-student roster', () => {
    const copy = buildSimpleExplanation(
      input({ totalStudents: 1, inProgressStudents: 1 }),
    );

    expect(copy.headline).toBe(
      'Clearance is just starting: 1 student has not finished any requirement yet.',
    );
    expect(copy.statusDescription).toContain('1 student is partway through');
  });
});

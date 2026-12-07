import { describe, expect, it } from 'vitest';
import { emailLookupCandidates, isValidEmailAddress, sanitizeEmail } from '../lib/email.js';

describe('email helpers', () => {
  it('strips a pasted leading dash and invisible characters', () => {
    expect(sanitizeEmail(' \u2014mark@gmail.com ')).toBe('mark@gmail.com');
    expect(sanitizeEmail('\u2013\u2014-jane@omsc.edu.ph')).toBe('jane@omsc.edu.ph');
    expect(sanitizeEmail('\u200bjuan@omsc.edu.ph')).toBe('juan@omsc.edu.ph');
  });

  it('rejects addresses that would fail delivery', () => {
    expect(isValidEmailAddress('\u2014mark@gmail.com')).toBe(false);
    expect(isValidEmailAddress('-mark@gmail.com')).toBe(false);
    expect(isValidEmailAddress('mark..cruz@gmail.com')).toBe(false);
    expect(isValidEmailAddress('mark@gmail.com')).toBe(true);
    expect(isValidEmailAddress('260000405@omsc.edu.ph')).toBe(true);
  });

  it('includes legacy dashed variants when resolving an account', () => {
    const candidates = emailLookupCandidates('mark@gmail.com');
    expect(candidates).toContain('mark@gmail.com');
    expect(candidates).toContain('\u2014mark@gmail.com');
    expect(candidates).toContain('-mark@gmail.com');
  });
});

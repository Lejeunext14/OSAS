import { describe, it, expect } from 'vitest';
import { hashPassword, isHashedPassword, verifyPassword } from '../lib/password.js';

describe('password hashing', () => {
  it('never stores the plaintext password and uses a unique salt', () => {
    const first = hashPassword('CorrectHorse#123');
    const second = hashPassword('CorrectHorse#123');

    expect(first).not.toBe('CorrectHorse#123');
    expect(first).not.toBe(second);
    expect(isHashedPassword(first)).toBe(true);
    expect(isHashedPassword(second)).toBe(true);
  });

  it('verifies only the correct password', () => {
    const stored = hashPassword('CorrectHorse#123');

    expect(verifyPassword('CorrectHorse#123', stored)).toBe(true);
    expect(verifyPassword('correcthorse#123', stored)).toBe(false);
    expect(verifyPassword('', stored)).toBe(false);
  });

  it('accepts legacy plaintext only for migration compatibility', () => {
    expect(isHashedPassword('password123')).toBe(false);
    expect(verifyPassword('password123', 'password123')).toBe(true);
    expect(verifyPassword('wrong', 'password123')).toBe(false);
  });

  it('rejects malformed hashes instead of throwing', () => {
    expect(verifyPassword('anything', 'scrypt$broken')).toBe(false);
    expect(verifyPassword('anything', 'scrypt$0$0$0$00$00')).toBe(false);
  });
});

/**
 * Email input hardening.
 *
 * Copy/paste from rich text (docs, chat, phone keyboards) can prepend a dash
 * character to an address, e.g. "—name@gmail.com". Stored as-is, the address is
 * rejected by the mail provider, so password-reset codes silently never arrive.
 * Sanitize before storing or sending, validate what remains, and keep lookup
 * tolerant of rows that were saved before this guard existed.
 */

// ASCII hyphen plus the common Unicode dashes.
const DASH_CHARACTERS = ['-', '\u2013', '\u2014', '\u2012', '\u2015'] as const;
const LEADING_ARTIFACTS = /^[\s\u2013\u2014\u2012\u2015-]+/;
const INVISIBLE_CHARACTERS = /[\u00a0\u200b-\u200d\ufeff]/g;

// Local part must start with a letter or digit; domain labels may not start or
// end with a hyphen. This is intentionally stricter than a raw RFC 5322 parse:
// the address is used as a delivery target, not just an identifier.
const EMAIL_PATTERN =
  /^[A-Za-z0-9][A-Za-z0-9._%+'-]*@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

const MAX_EMAIL_LENGTH = 254;
const MAX_LOCAL_PART_LENGTH = 64;
const MAX_DOMAIN_LENGTH = 253;

/** Trim, lowercase, and strip dashes/invisible characters pasted in front. */
export function sanitizeEmail(raw: unknown): string {
  return String(raw ?? '')
    .replace(INVISIBLE_CHARACTERS, '')
    .trim()
    .toLowerCase()
    .replace(LEADING_ARTIFACTS, '')
    .trim();
}

/** Validate an already-sanitized address. */
export function isValidEmailAddress(email: string): boolean {
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH) return false;
  if (!EMAIL_PATTERN.test(email)) return false;

  const separator = email.lastIndexOf('@');
  const localPart = email.slice(0, separator);
  const domain = email.slice(separator + 1);
  if (localPart.length === 0 || localPart.length > MAX_LOCAL_PART_LENGTH) return false;
  if (domain.length === 0 || domain.length > MAX_DOMAIN_LENGTH) return false;
  if (localPart.includes('..')) return false;

  return true;
}

/**
 * Addresses to try when resolving an account by email. Older rows may still
 * store a pasted leading dash, so accept the clean form and the dashed forms.
 */
export function emailLookupCandidates(email: string): string[] {
  const candidates = new Set<string>([email]);
  for (const dash of DASH_CHARACTERS) {
    candidates.add(`${dash}${email}`);
  }
  return [...candidates];
}

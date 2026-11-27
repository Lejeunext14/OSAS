/**
 * Remembers which semester an admin last looked at so the choice carries over
 * between Overview, Analytics, Students and the Report masterlist.
 *
 * '' = the active term (server default), 'ALL' = every semester, otherwise an
 * academic term id.
 */
const ADMIN_KEY = 'osas_admin_term_scope';
const ORG_KEY = 'osas_org_term_scope';

function read(key: string): string {
	try {
		return localStorage.getItem(key) ?? '';
	} catch {
		return '';
	}
}

function write(key: string, value: string): void {
	try {
		if (value) localStorage.setItem(key, value);
		else localStorage.removeItem(key);
	} catch {
		/* storage unavailable — the scope just won't persist */
	}
}

export function readStoredTermScope(): string {
	return read(ADMIN_KEY);
}

export function storeTermScope(value: string): void {
	write(ADMIN_KEY, value);
}

/** Same idea for the organization workspace (dashboard, students, reports). */
export function readStoredOrgTermScope(): string {
	return read(ORG_KEY);
}

export function storeOrgTermScope(value: string): void {
	write(ORG_KEY, value);
}

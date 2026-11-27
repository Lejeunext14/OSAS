import { COURSE_OPTIONS } from "./courses";

/**
 * Fallbacks used when the Settings API is unreachable (offline dev, cold
 * serverless start, or an older API build). The admin-managed values always
 * win when they are available.
 */
export const FALLBACK_PROGRAMS = COURSE_OPTIONS.map((course) => ({
	id: `fallback-${course.code}`,
	code: course.code,
	name: course.name,
	isActive: true,
}));

export const FALLBACK_SECTIONS = ["A", "B", "C", "D"];

export const FALLBACK_YEAR_LEVELS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

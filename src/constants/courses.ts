export interface CourseOption {
	code: string;
	name: string;
}

export const COURSE_OPTIONS: CourseOption[] = [
	{ code: "BSIT", name: "Bachelor of Science in Information Technology" },
	{ code: "BSBA-OM", name: "Bachelor of Science in Business Administration major in Operations Management" },
	{ code: "BSBA-FM", name: "Bachelor of Science in Business Administration major in Financial Management" },
	{ code: "BEEd", name: "Bachelor of Elementary Education" },
	{ code: "BSOA", name: "Bachelor of Science in Office Administration" },
];

export const COURSE_NAMES: Record<string, string> = Object.fromEntries(
	COURSE_OPTIONS.map((c) => [c.code, c.name]),
);
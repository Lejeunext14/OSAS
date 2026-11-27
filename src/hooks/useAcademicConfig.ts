import { useEffect, useState } from "react";
import { api } from "../services/api";
import {
	FALLBACK_PROGRAMS,
	FALLBACK_SECTIONS,
	FALLBACK_YEAR_LEVELS,
} from "../constants/academicConfig";

export interface AcademicProgram {
	id: string;
	code: string;
	name: string;
	isActive: boolean;
}

export interface AcademicSection {
	id: string;
	name: string;
	isActive: boolean;
}

export interface AcademicYearLevel {
	id: string;
	name: string;
	order: number;
	isActive: boolean;
}

export interface AcademicConfig {
	programs: AcademicProgram[];
	sections: AcademicSection[];
	yearLevels: AcademicYearLevel[];
	/** Active programs (falls back to the built-in list when empty). */
	activePrograms: AcademicProgram[];
	/** Active section names (falls back to A–D when empty). */
	activeSections: string[];
	/** Active year level names in configured order (falls back to 1st–4th Year). */
	activeYearLevels: string[];
	loading: boolean;
}

type ConfigData = Pick<AcademicConfig, "programs" | "sections" | "yearLevels">;

const FALLBACK_SECTIONS_AS_RECORDS: AcademicSection[] = FALLBACK_SECTIONS.map((name) => ({
	id: `fallback-${name}`,
	name,
	isActive: true,
}));

const FALLBACK_YEAR_LEVELS_AS_RECORDS: AcademicYearLevel[] = FALLBACK_YEAR_LEVELS.map((name, index) => ({
	id: `fallback-${name}`,
	name,
	order: index + 1,
	isActive: true,
}));

const FALLBACK_DATA: ConfigData = {
	programs: FALLBACK_PROGRAMS,
	sections: FALLBACK_SECTIONS_AS_RECORDS,
	yearLevels: FALLBACK_YEAR_LEVELS_AS_RECORDS,
};

const CACHE_TTL_MS = 60_000;
let cache: { data: ConfigData; at: number } | null = null;

/** Call after an admin creates/updates/deletes a program, section, or year level. */
export function invalidateAcademicConfig(): void {
	cache = null;
}

export async function loadAcademicConfig(force = false): Promise<ConfigData> {
	if (!force && cache && Date.now() - cache.at < CACHE_TTL_MS) {
		return cache.data;
	}

	const [programs, sections, yearLevels] = await Promise.all([
		api.settings.getPrograms(),
		api.settings.getSections(),
		api.settings.getYearLevels(),
	]);

	const data: ConfigData = { programs, sections, yearLevels };
	cache = { data, at: Date.now() };
	return data;
}

function derive(data: ConfigData, loading: boolean): AcademicConfig {
	const activePrograms = data.programs.filter((program) => program.isActive);
	const activeSections = data.sections
		.filter((section) => section.isActive)
		.map((section) => section.name);
	const activeYearLevels = [...data.yearLevels]
		.filter((level) => level.isActive)
		.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
		.map((level) => level.name);

	return {
		...data,
		activePrograms: activePrograms.length > 0 ? activePrograms : FALLBACK_PROGRAMS,
		activeSections: activeSections.length > 0 ? activeSections : FALLBACK_SECTIONS,
		activeYearLevels: activeYearLevels.length > 0 ? activeYearLevels : FALLBACK_YEAR_LEVELS,
		loading,
	};
}

/**
 * Loads the admin-managed programs, sections, and year levels once per minute
 * (shared across every form) so student and org screens always match Settings.
 */
export function useAcademicConfig(): AcademicConfig {
	const [state, setState] = useState<AcademicConfig>(() =>
		cache
			? derive(cache.data, false)
			: derive(FALLBACK_DATA, true),
	);

	useEffect(() => {
		let active = true;
		loadAcademicConfig()
			.then((data) => {
				if (active) setState(derive(data, false));
			})
			.catch(() => {
				if (active) setState((prev) => ({ ...prev, loading: false }));
			});
		return () => {
			active = false;
		};
	}, []);

	return state;
}

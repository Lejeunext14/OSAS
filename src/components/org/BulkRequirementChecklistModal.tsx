import React, { useState, useMemo, useEffect } from "react";
import { Label } from "flowbite-react";
import { Search, CheckCircle2, Users, AlertTriangle, ChevronDown, ChevronRight, Clock, XCircle } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import TablePagination, { usePagination } from "../shared/TablePagination";
import { api, type ClearanceChecklistResponse, type RequirementDefinitionItem, type StudentListItem } from "../../services/api";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";

interface BulkRequirementChecklistModalProps {
	show: boolean;
	onClose: () => void;
	orgName: string;
	orgCode: string;
	members?: Array<{ student: StudentListItem; orgStatus: "CLEARED" | "PENDING" | "N/A"; hasActiveViolations: boolean }>;
}

type ReqFilter = "all" | "pending" | "cleared";

const REQ_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
	CLEARED:    { label: "Cleared",   color: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800" },
	SUBMITTED:  { label: "Submitted", color: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800" },
	PENDING:    { label: "Pending",   color: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800" },
	DEFICIENT:  { label: "Deficient", color: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800" },
	FLAGGED:    { label: "Flagged",   color: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800" },
	Checked:    { label: "Cleared",   color: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800" },
};

/**
 * Master checklist for an organization.
 *
 * Organizations verify requirement-level compliance (their own requirements)
 * here. There is no final clearance sign-off: the overall clearance state is
 * derived automatically once every applicable requirement is CLEARED.
 */
const BulkRequirementChecklistModal: React.FC<BulkRequirementChecklistModalProps> = ({ show, onClose, orgName, orgCode, members }) => {
	const { activeSections, activeYearLevels } = useAcademicConfig();
	const [searchTerm, setSearchTerm] = useState("");
	const [filters, setFilters] = useState({ year: "All Years", section: "All Sections" });
	const [reqFilter, setReqFilter] = useState<ReqFilter>("all");
	const [expandedStudents, setExpandedStudents] = useState<Set<string>>(new Set());

	const [liveData, setLiveData] = useState<ClearanceChecklistResponse | null>(null);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [orgRequirementCodes, setOrgRequirementCodes] = useState<string[]>([]);
	// Requirement-level sign-offs made in this session, keyed by StudentRequirement id.
	const [reqOverrides, setReqOverrides] = useState<Record<string, string>>({});
	const [togglingReqId, setTogglingReqId] = useState<string | null>(null);
	const [toggleError, setToggleError] = useState<string | null>(null);

	useEffect(() => {
		if (!show) return;
		const loadChecklist = async () => {
			try {
				const [res, orgReqs] = await Promise.all([
					api.organizations.getClearanceChecklist(orgCode),
					api.organizations
						.getCustomRequirements(orgCode, true)
						.catch(() => [] as RequirementDefinitionItem[]),
				]);
				setOrgRequirementCodes(orgReqs.map((r) => r.code));
				setReqOverrides({});
				setToggleError(null);
				if (res && res.checklist) {
					setLoadError(null);
					setLiveData(res);
					setExpandedStudents(new Set());
				}
			} catch (err) {
				console.warn("Live checklist fetch failed:", err);
				setLoadError("Could not load the clearance checklist. Check your connection and try again.");
			}
		};
		loadChecklist();
	}, [show, orgCode]);

	// Build a lookup of studentListItem by studentId for quick requirement access
	const memberRequirementsMap = useMemo(() => {
		const map: Record<string, StudentListItem["requirements"]> = {};
		members?.forEach(({ student }) => {
			map[student.id] = student.requirements;
		});
		return map;
	}, [members]);

	const rows = useMemo(() => {
		if (!liveData) return [];
		const normalizedSearch = searchTerm.toLowerCase();
		return liveData.checklist.filter((item) => {
			const matchesSearch =
				item.name.toLowerCase().includes(normalizedSearch) ||
				item.schoolId.toLowerCase().includes(normalizedSearch);
			const matchesYear = filters.year === "All Years" || item.year === filters.year;
			const matchesSection = filters.section === "All Sections" || item.section === filters.section;

			// Requirement filter: only show students who have pending/cleared reqs depending on filter
			if (reqFilter !== "all") {
				const reqs = rowRequirements(item);
				const hasPending = reqs.some((r) => r.status !== "CLEARED" && r.status !== "Checked");
				if (reqFilter === "pending" && !hasPending) return false;
				if (reqFilter === "cleared" && hasPending) return false;
			}

			return matchesSearch && matchesYear && matchesSection;
		});
	}, [liveData, searchTerm, filters, reqFilter, memberRequirementsMap]);

	const { page, setPage, totalPages, totalItems, pageSize, paginatedItems: paginatedRows } = usePagination(rows);

	const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
		const { name, value } = e.target;
		setFilters(prev => ({ ...prev, [name]: value }));
	};

	const toggleExpanded = (studentId: string) => {
		setExpandedStudents((prev) => {
			const next = new Set(prev);
			if (next.has(studentId)) next.delete(studentId);
			else next.add(studentId);
			return next;
		});
	};

	const effectiveStatus = (req: { id: string; status: string }) => reqOverrides[req.id] ?? req.status;

	const primaryCode = liveData?.requirementCode ?? null;

	const isOrgRequirement = (code: string) => code === primaryCode || orgRequirementCodes.includes(code);

	// The resolved clearance requirement is what the org is actually evaluated
	// on, but it may not be part of the member's general requirement list (it can
	// be owned by SAS rather than the org). Synthesize its row from the checklist
	// payload so every org gets a Verify action for it.
	const rowRequirements = (item: ClearanceChecklistResponse["checklist"][number]) => {
		const reqs = memberRequirementsMap[item.studentId] || [];
		if (!primaryCode || reqs.some((r) => r.code === primaryCode)) return reqs;
		return [
			{
				id: item.requirementId ?? `primary-${item.studentId}`,
				code: primaryCode,
				name: liveData?.requirementName || "Clearance Requirement",
				category: "ORGANIZATION",
				status: item.status,
				remarks: item.remarks,
			},
			...reqs,
		];
	};

	const handleToggleOrgRequirement = async (
		studentId: string,
		req: { id: string; code: string; status: string; name: string }
	) => {
		const current = effectiveStatus(req);
		const nextStatus = current === "CLEARED" || current === "Checked" ? "PENDING" : "CLEARED";
		setTogglingReqId(req.id);
		setToggleError(null);
		try {
			await api.students.toggleRequirement(
				studentId,
				req.id,
				nextStatus,
				nextStatus === "CLEARED"
					? `Verified in Master Checklist by ${orgName}`
					: `Unverified in Master Checklist by ${orgName}`
			);
			setReqOverrides((prev) => ({ ...prev, [req.id]: nextStatus }));
		} catch (err) {
			console.warn("Toggle org requirement failed:", err);
			setToggleError(err instanceof Error ? err.message : `Could not update "${req.name}".`);
		} finally {
			setTogglingReqId(null);
		}
	};

	const labelClass = "text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1";

	return (
		<CustomModal
			show={show}
			onClose={onClose}
			maxWidth="max-w-7xl"
			title="Master Requirement Checklist"
			subtitle={`Verify your own requirements for ${orgName} — final clearance is automatic`}
			icon={CheckCircle2}
		>
			<div className="flex flex-col h-full">
				{/* Advanced Filters */}
				<div className="p-8 -m-10 mb-10 bg-gray-50/50 dark:bg-gray-800/30 border-b border-gray-100 dark:border-gray-800">
					<div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-6">
						<div className="lg:col-span-2 space-y-2 text-left">
							<Label className={labelClass}>Search Members</Label>
							<div className="relative">
								<Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
								<input
									type="text"
									placeholder="Name or Student ID..."
									value={searchTerm}
									onChange={(e) => setSearchTerm(e.target.value)}
									className="w-full pl-10 pr-4 py-3 rounded-lg border-none bg-white dark:bg-gray-800 text-sm font-bold shadow-sm focus:ring-2 focus:ring-primary-900/10 transition-all"
								/>
							</div>
						</div>
						<div className="space-y-2 text-left">
							<Label className={labelClass}>Year Level</Label>
							<select name="year" value={filters.year} onChange={handleFilterChange} className="w-full py-3 rounded-lg border-none bg-white dark:bg-gray-800 text-sm font-bold shadow-sm cursor-pointer">
								<option>All Years</option>
								{activeYearLevels.map((yr) => (
									<option key={yr}>{yr}</option>
								))}
							</select>
						</div>
						<div className="space-y-2 text-left">
							<Label className={labelClass}>Section</Label>
							<select name="section" value={filters.section} onChange={handleFilterChange} className="w-full py-3 rounded-lg border-none bg-white dark:bg-gray-800 text-sm font-bold shadow-sm cursor-pointer">
								<option>All Sections</option>
								{activeSections.map((sec) => (
									<option key={sec}>{sec}</option>
								))}
							</select>
						</div>
					</div>

					{/* Requirement Item Status Filter */}
					<div className="mt-6 flex items-center gap-4 flex-wrap">
						<span className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Show Students:</span>
						{(["all", "pending", "cleared"] as ReqFilter[]).map((f) => (
							<button
								key={f}
								type="button"
								onClick={() => setReqFilter(f)}
								className={`px-4 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all ${
									reqFilter === f
										? f === "pending"
											? "bg-amber-600 text-white border-amber-600 shadow-md"
											: f === "cleared"
											? "bg-green-600 text-white border-green-600 shadow-md"
											: "bg-primary-900 text-white border-primary-900 shadow-md"
										: "bg-white dark:bg-gray-800 text-gray-400 border-gray-200 dark:border-gray-700"
								}`}
							>
								{f === "all" ? "All Students" : f === "pending" ? "Has Pending Items" : "All Cleared"}
							</button>
						))}
					</div>
				</div>

				{/* Table Body */}
				{loadError ? (
					<div className="flex items-center gap-3 p-8 rounded-xl bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400">
						<AlertTriangle size={20} />
						<p className="text-sm font-bold">{loadError}</p>
					</div>
				) : !liveData ? (
					<div className="flex items-center justify-center py-16">
						<p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Loading Checklist...</p>
					</div>
				) : rows.length === 0 ? (
					<div className="py-16 text-center">
						<p className="text-sm font-black text-gray-400 uppercase tracking-tight">No results found</p>
						<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Adjust your filters and try again</p>
					</div>
				) : (
					<div className="border border-gray-100 dark:border-gray-800 rounded-xl overflow-hidden shadow-sm bg-white dark:bg-gray-900">
						<table className="w-full text-left">
							<thead>
								<tr className="bg-gray-50/80 dark:bg-gray-800/80">
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400 w-6"></th>
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400">Student Info</th>
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-400 text-center">Pending Items</th>
									<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-widest text-center">{liveData.requirementName}</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-50 dark:divide-gray-800">
								{paginatedRows.map((item) => {
									const reqs = rowRequirements(item);
									const pendingCount = reqs.filter((r) => {
										const status = effectiveStatus(r);
										return status !== "CLEARED" && status !== "Checked";
									}).length;
									const rowStatus = item.requirementId
										? reqOverrides[item.requirementId] ?? item.status
										: item.status;
									const isExpanded = expandedStudents.has(item.studentId);
									return (
										<React.Fragment key={item.studentId}>
											<tr
												className={`hover:bg-gray-50/50 dark:hover:bg-primary-900/5 transition-colors ${reqs.length > 0 ? "cursor-pointer" : ""}`}
												onClick={() => reqs.length > 0 && toggleExpanded(item.studentId)}
											>
												<td className="px-4 py-3 text-center">
													{reqs.length > 0 && (
														<button
															type="button"
															onClick={(e) => { e.stopPropagation(); toggleExpanded(item.studentId); }}
															className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 transition-colors"
														>
															{isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
														</button>
													)}
												</td>
												<td className="px-4 py-3">
													<div className="flex items-center gap-4">
														<div className="h-10 w-10 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center font-black text-xs text-gray-500 shrink-0">
															{item.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
														</div>
														<div>
															<p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{item.name}</p>
															<p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">{item.schoolId} · {item.course} · {item.year} · Sec {item.section}</p>
														</div>
													</div>
												</td>
												<td className="px-4 py-3 text-center">
													{pendingCount > 0 ? (
														<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-[10px] font-black text-amber-700 dark:text-amber-400">
															<Clock size={10} />
															{pendingCount} Pending
														</span>
													) : reqs.length > 0 ? (
														<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-[10px] font-black text-green-700 dark:text-green-400">
															<CheckCircle2 size={10} />
															All Cleared
														</span>
													) : (
														<span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">—</span>
													)}
												</td>
												<td className="px-4 py-3 text-center" onClick={(e) => e.stopPropagation()}>													<span className={`inline-flex rounded-lg px-3 py-1 text-[9px] font-black uppercase tracking-widest border ${
														rowStatus === "CLEARED"
															? "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800"
															: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800"
													}`}>
														{rowStatus === "CLEARED" ? "Cleared" : "Pending"}
													</span>
												</td>
											</tr>

											{/* Expanded Requirement Items Sub-table */}
											{isExpanded && reqs.length > 0 && (
												<tr>
													<td colSpan={4} className="p-0 bg-gray-50/60 dark:bg-gray-800/30">
														<div className="px-16 py-4 space-y-2 border-t border-gray-100 dark:border-gray-800">
															<p className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em]">Individual Requirements</p>
															<p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 mb-3">
																Check the boxes on this organization's own requirements to verify compliance. Final clearance is computed automatically.
															</p>
															<div className="grid grid-cols-1 gap-2">
																{reqs.map((req) => {																			const status = effectiveStatus(req);
																			const isCleared = status === "CLEARED" || status === "Checked";
																			const isOrgReq = isOrgRequirement(req.code);
																	const cfg = REQ_STATUS_CONFIG[status] || { label: status, color: "bg-gray-50 text-gray-600 border-gray-200" };
																	return (
																		<div
																			key={req.id}
																			className={`flex items-center justify-between gap-4 px-4 py-2.5 rounded-lg border ${
																				isCleared
																					? "bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800"
																					: "bg-amber-50/50 dark:bg-amber-900/10 border-amber-100 dark:border-amber-900/40"
																			}`}
																		>
																			<div className="flex items-center gap-3">
																				{isCleared ? (
																					<CheckCircle2 size={14} className="text-green-500 shrink-0" />
																				) : (
																					<XCircle size={14} className="text-amber-500 shrink-0" />
																				)}
																				<div>
																					<p className="text-xs font-bold text-gray-900 dark:text-gray-100">{req.name}</p>
																					{req.code && (
																						<p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{req.code} · {req.category}</p>
																					)}
																				</div>
																			</div>
																			<div className="flex items-center gap-3 shrink-0">
																				{isOrgReq && !req.id.startsWith("primary-") ? (
																					<label className="flex items-center gap-1.5 cursor-pointer" title="Verify this organization requirement">
																						<input
																							type="checkbox"
																							checked={isCleared}
																							disabled={togglingReqId === req.id}
																							onChange={() => handleToggleOrgRequirement(item.studentId, req)}
																							className="h-4 w-4 rounded border-gray-300 text-primary-900 focus:ring-primary-900/20 focus:ring-2 accent-primary-900 cursor-pointer disabled:opacity-50"
																						/>
																						<span className="text-[9px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">Verify</span>
																					</label>
																				) : isOrgReq ? (
																					<span className="text-[9px] font-bold text-gray-400 italic">No record this term</span>
																				) : null}
																				{req.remarks && (
																					<span className="text-[9px] text-gray-400 italic max-w-[180px] truncate">{req.remarks}</span>
																				)}
																				<span className={`inline-flex px-2.5 py-0.5 rounded-lg border text-[9px] font-black uppercase tracking-widest ${cfg.color}`}>
																					{cfg.label}
																				</span>
																			</div>
																		</div>
																	);
																})}
															</div>
														</div>
													</td>
												</tr>
											)}
										</React.Fragment>
									);
								})}
							</tbody>
						</table>
						<TablePagination
							page={page}
							totalPages={totalPages}
							totalItems={totalItems}
							pageSize={pageSize}
							onPageChange={setPage}
						/>
					</div>
				)}

				{/* Footer Info */}
				<div className="mt-8 flex items-center gap-2">
					<Users size={14} className="text-primary-900" />
					<span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
						{liveData ? liveData.checklist.length : 0} Members ({rows.length} shown)
					</span>
				</div>

				{toggleError && (
					<div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-lg bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 text-xs font-bold">
						<AlertTriangle size={16} />
						{toggleError}
					</div>
				)}

				<div className="mt-10 pt-8 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-4">
					<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500">
						Verify only your organization's requirements. Final clearance is automatic and cannot be signed off here.
					</p>
					<button onClick={onClose} className="px-8 py-3 rounded-lg bg-primary-900 text-white text-[10px] font-black uppercase tracking-widest shadow-xl shadow-primary-900/20 hover:bg-black transition-all active:scale-95">
						Close
					</button>
				</div>
			</div>
		</CustomModal>
	);
};

export default BulkRequirementChecklistModal;

import React, { useState, useMemo, useEffect } from "react";
import { Label } from "flowbite-react";
import { Search, CheckCircle2, Users, AlertTriangle } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { api, type ClearanceChecklistResponse } from "../../services/api";
import { useToast } from "../../context/ToastContext";

interface BulkRequirementChecklistModalProps {
	show: boolean;
	onClose: () => void;
	orgName: string;
	orgCode: string;
}

// Checkbox state per student (real Prisma user UUID from the live checklist).
type CheckedStates = Record<string, boolean>;

const BulkRequirementChecklistModal: React.FC<BulkRequirementChecklistModalProps> = ({ show, onClose, orgName, orgCode }) => {
	const toast = useToast();
	const [searchTerm, setSearchTerm] = useState("");
	const [filters, setFilters] = useState({
		year: "All Years",
		section: "All Sections",
	});

	const [liveData, setLiveData] = useState<ClearanceChecklistResponse | null>(null);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [isSyncing, setIsSyncing] = useState(false);
	const [syncMessage, setSyncMessage] = useState<string | null>(null);
	const [checkedStates, setCheckedStates] = useState<CheckedStates>({});
	const [selectAll, setSelectAll] = useState(false);

	useEffect(() => {
		if (!show) return;
		const loadChecklist = async () => {
			try {
				const res = await api.organizations.getClearanceChecklist(orgCode);
				if (res && res.checklist) {
					// A successful reload supersedes any prior sync feedback/errors.
					setSyncMessage(null);
					setLoadError(null);
					setLiveData(res);
					const initialStates: CheckedStates = {};
					res.checklist.forEach((item) => {
						initialStates[item.studentId] = item.status === "CLEARED";
					});
					setCheckedStates(initialStates);
					setSelectAll(res.checklist.length > 0 ? res.checklist.every((item) => item.status === "CLEARED") : false);
				}
			} catch (err) {
				console.warn("Live checklist fetch failed:", err);
				setLoadError("Could not load the clearance checklist. Check your connection and try again.");
			}
		};
		loadChecklist();
	}, [show, orgCode]);

	const rows = useMemo(() => {
		if (!liveData) return [];
		const normalizedSearch = searchTerm.toLowerCase();
		return liveData.checklist.filter((item) => {
			const matchesSearch =
				item.name.toLowerCase().includes(normalizedSearch) ||
				item.schoolId.toLowerCase().includes(normalizedSearch);
			const matchesYear = filters.year === "All Years" || item.year === filters.year;
			const matchesSection = filters.section === "All Sections" || item.section === filters.section;
			return matchesSearch && matchesYear && matchesSection;
		});
	}, [liveData, searchTerm, filters]);

	const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
		const { name, value } = e.target;
		setFilters(prev => ({ ...prev, [name]: value }));
	};

	const handleCheckboxChange = (studentId: string) => {
		setCheckedStates((prev) => ({
			...prev,
			[studentId]: !prev[studentId],
		}));
		setSelectAll(false);
	};

const handleSelectAllChange = () => {
		setSelectAll((prev) => {
			const newValue = !prev;
			setCheckedStates(() => {
				const updated: CheckedStates = {};
				liveData?.checklist.forEach((item) => {
					updated[item.studentId] = newValue;
				});
				return updated;
			});
			return newValue;
		});
	};

	const labelClass = "text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 ml-1";

	return (
		<CustomModal
			show={show}
			onClose={onClose}
			maxWidth="max-w-7xl"
			title="Master Requirement Checklist"
			subtitle={`Batch process student records for ${orgName}`}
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
									className="w-full pl-10 pr-4 py-3 rounded-xl border-none bg-white dark:bg-gray-800 text-sm font-bold shadow-sm focus:ring-2 focus:ring-primary-900/10 transition-all"
								/>
							</div>
						</div>
						<div className="space-y-2 text-left">
							<Label className={labelClass}>Year Level</Label>
							<select name="year" value={filters.year} onChange={handleFilterChange} className="w-full py-3 rounded-xl border-none bg-white dark:bg-gray-800 text-sm font-bold shadow-sm cursor-pointer">
								<option>All Years</option>
								<option>1st Year</option>
								<option>2nd Year</option>
								<option>3rd Year</option>
								<option>4th Year</option>
							</select>
						</div>
						<div className="space-y-2 text-left">
							<Label className={labelClass}>Section</Label>
							<select name="section" value={filters.section} onChange={handleFilterChange} className="w-full py-3 rounded-xl border-none bg-white dark:bg-gray-800 text-sm font-bold shadow-sm cursor-pointer">
								<option>All Sections</option>
								<option>A</option>
								<option>B</option>
								<option>C</option>
								<option>D</option>
							</select>
						</div>
					</div>
				</div>

				{/* Table Body */}
				{loadError ? (
					<div className="flex items-center gap-3 p-8 rounded-3xl bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400">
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
					<div className="border border-gray-100 dark:border-gray-800 rounded-3xl overflow-hidden shadow-sm bg-white dark:bg-gray-900">
						<table className="w-full text-left">
							<thead>
								<tr className="bg-gray-50/80 dark:bg-gray-800/80">
									<th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Student Info</th>
									<th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-center">{liveData.requirementName}</th>
									<th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-center">
										<div className="flex items-center gap-2">
											<input
												type="checkbox"
												checked={selectAll}
												onChange={handleSelectAllChange}
												className="h-4 w-4 rounded border-primary-600 cursor-pointer accent-primary-600"
												id="select-all-toggle"
											/>
											<span className="text-[9px] font-black text-gray-600 dark:text-gray-300 uppercase tracking-widest">Select All</span>
										</div>
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-50 dark:divide-gray-800">
								{rows.map((item) => (
									<tr key={item.studentId} className="hover:bg-gray-50/50 dark:hover:bg-primary-900/5 transition-colors">
										<td className="px-8 py-5">
											<div className="flex items-center gap-4">
												<div className="h-10 w-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center font-black text-xs text-gray-500">
													{item.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
												</div>
												<div>
													<p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{item.name}</p>
													<p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">{item.schoolId} · {item.course} · {item.year} · Sec {item.section}</p>
												</div>
											</div>
										</td>
										<td className="px-8 py-5 text-center">
											<input
												type="checkbox"
												id={`chk-${item.studentId}`}
												checked={!!checkedStates[item.studentId]}
												onChange={() => handleCheckboxChange(item.studentId)}
												className="h-5 w-5 rounded-lg border-gray-200 text-primary-900 focus:ring-primary-900/20 focus:ring-2 accent-primary-900 cursor-pointer"
											/>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}

				{/* Footer Info */}
				<div className="mt-8 flex items-center gap-2">
					<Users size={14} className="text-primary-900" />
					<span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
						{liveData ? liveData.checklist.length : 0} Members ({rows.length} shown)
					</span>
				</div>

				{syncMessage && (
					<div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-green-50 dark:bg-green-900/10 text-green-700 dark:text-green-400 text-xs font-bold">
						<CheckCircle2 size={16} />
						{syncMessage}
					</div>
				)}

				<div className="mt-10 pt-8 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-4">
					<button onClick={onClose} className="px-8 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-gray-600 transition-all">
						Discard
					</button>
					<button
						disabled={isSyncing}
						onClick={async () => {
							setIsSyncing(true);
							setSyncMessage(null);
							try {
								const selectedIds = Object.entries(checkedStates)
									.filter(([, isChecked]) => isChecked)
									.map(([studentId]) => studentId);

								if (selectedIds.length > 0) {
									const status = selectAll ? 'PENDING' : 'CLEARED';
									const result = await api.organizations.bulkUpdateClearance(
										orgCode,
										selectedIds,
										status,
										`Bulk ${status.toLowerCase()} signed off by ${orgName}`
									);
									const statusText = status === 'CLEARED' ? 'cleared' : 'set to pending';
									setSyncMessage(`Successfully updated ${result.updatedCount} student${result.updatedCount === 1 ? "" : "s"} ${statusText}.`);
									toast.success("Clearance Updated", `${result.updatedCount} student(s) ${statusText}`);
								}
								onClose();
							} catch (err) {
								console.warn("Bulk clearance sync failed:", err);
								setSyncMessage("Sync failed. Please try again.");
							} finally {
								setIsSyncing(false);
							}
						}}
						className="px-10 py-3 rounded-xl bg-primary-900 text-white text-[10px] font-black uppercase tracking-widest shadow-xl shadow-primary-900/20 hover:bg-black transition-all active:scale-95"
					>
						{isSyncing ? "Syncing..." : "Sync Changes"}
					</button>
				</div>
			</div>
		</CustomModal>
	);
};

export default BulkRequirementChecklistModal;
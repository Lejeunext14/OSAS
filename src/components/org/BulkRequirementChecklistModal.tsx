import React, { useState, useMemo, useEffect } from "react";
import { Label } from "flowbite-react";
import { Search, CheckCircle2, Users } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { api, type ClearanceChecklistResponse } from "../../services/api";
import { USER_REGISTRY } from "../../services/mockRegistry";

interface BulkRequirementChecklistModalProps {
	show: boolean;
	onClose: () => void;
	orgName: string;
	orgCode?: string;
}

// 1. Define the TypeScript structure for tracking the checkbox states
interface CheckedStates {
	[studentId: string]: {
		[requirementId: string]: boolean;
	};
}

const BulkRequirementChecklistModal: React.FC<BulkRequirementChecklistModalProps> = ({ show, onClose, orgName, orgCode }) => {
	const [searchTerm, setSearchTerm] = useState("");
	const [filters, setFilters] = useState({
		year: "All Years",
		section: "All Sections",
		department: "All Departments",
		semester: "1st Semester"
	});

	const [liveData, setLiveData] = useState<ClearanceChecklistResponse | null>(null);
	const [isSyncing, setIsSyncing] = useState(false);

	// 2. Add state to keep track of checked boxes
	const [checkedStates, setCheckedStates] = useState<CheckedStates>({});

	const code = orgCode || (orgName.includes("SSG") ? "SSG" : orgName.split(" ")[0]);

	useEffect(() => {
		if (!show) return;
		const loadChecklist = async () => {
			try {
				const res = await api.organizations.getClearanceChecklist(code);
				if (res && res.checklist) {
					setLiveData(res);
					const initialStates: CheckedStates = {};
					res.checklist.forEach((item) => {
						initialStates[item.studentId] = {
							req1: item.status === "CLEARED",
						};
					});
					setCheckedStates(initialStates);
				}
			} catch (err) {
				console.warn("Live checklist fetch failed, using fallback:", err);
			}
		};
		loadChecklist();
	}, [show, code]);

	const requirements = [
		{ id: "req1", name: "Paid" },
	];

	const students = useMemo(() => {
		const normalizedSearch = searchTerm.toLowerCase();

		return USER_REGISTRY.filter((user) => {
			if (user.role !== "Student") return false;

			const fullName = `${user.profile.firstName ?? ""} ${user.profile.lastName ?? ""}`.toLowerCase();
			const matchesSearch =
				fullName.includes(normalizedSearch) ||
				(user.studentId?.toLowerCase().includes(normalizedSearch) ?? false) ||
				(user.profile.schoolId ?? "").toLowerCase().includes(normalizedSearch);

			const matchesYear = filters.year === "All Years" || user.profile.year === filters.year;
			const matchesSection = filters.section === "All Sections" || user.profile.section === filters.section;
			const matchesDept = filters.department === "All Departments" || user.profile.department === filters.department;

			return matchesSearch && matchesYear && matchesSection && matchesDept;
		});
	}, [searchTerm, filters]);

	// 3. Create a handler function to toggle the checkbox
	const handleCheckboxChange = (studentId: string, requirementId: string) => {
		setCheckedStates((prev) => ({
			...prev,
			[studentId]: {
				...prev[studentId],
				// If it doesn't exist yet, it treats undefined as false, then flips to true
				[requirementId]: !prev[studentId]?.[requirementId],
			},
		}));
	};

	const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
		const { name, value } = e.target;
		setFilters(prev => ({ ...prev, [name]: value }));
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
					<div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-6">
						<div className="lg:col-span-2 space-y-2 text-left">
							<Label className={labelClass}>Search Members</Label>
							<div className="relative">
								<Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
								<input
									type="text"
									placeholder="Name or ID..."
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
						<div className="space-y-2 text-left">
							<Label className={labelClass}>Semester</Label>
							<select name="semester" value={filters.semester} onChange={handleFilterChange} className="w-full py-3 rounded-xl border-none bg-white dark:bg-gray-800 text-sm font-bold shadow-sm cursor-pointer">
								<option>1st Semester</option>
								<option>2nd Semester</option>
								<option>3rd Semester (Summer)</option>
							</select>
						</div>
					</div>
				</div>

				{/* Table Body */}
				<div className="border border-gray-100 dark:border-gray-800 rounded-3xl overflow-hidden shadow-sm bg-white dark:bg-gray-900">
					<table className="w-full text-left">
						<thead>
							<tr className="bg-gray-50/80 dark:bg-gray-800/80">
								<th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Student Info</th>
								{requirements.map(req => (
									<th key={req.id} className="px-8 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400 text-center">
										{req.name}
									</th>
								))}
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800">
							{students.map(student => (
								<tr key={student.id} className="hover:bg-gray-50/50 dark:hover:bg-primary-900/5 transition-colors">
									<td className="px-8 py-5">
										<div className="flex items-center gap-4">
											<div className="h-10 w-10 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center font-black text-xs text-gray-500">
												{student.profile.firstName?.[0]}{student.profile.lastName?.[0]}
											</div>
											<div>
												<p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">{student.profile.firstName} {student.profile.lastName}</p>
												<p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">{student.studentId}</p>
											</div>
										</div>
									</td>
									{requirements.map(req => (
										<td key={req.id} className="px-8 py-5 text-center">
											<input
												type="checkbox"
												id={`chk-${student.id}-${req.id}`}
												checked={!!checkedStates[student.id]?.[req.id]}
												onChange={() => handleCheckboxChange(student.id, req.id)}
												className="h-5 w-5 rounded-lg border-gray-200 text-primary-900 focus:ring-primary-900/20 focus:ring-2 accent-primary-900 cursor-pointer"
											/>
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>

				{/* Footer Info */}
				<div className="mt-8 flex items-center gap-2">
					<Users size={14} className="text-primary-900" />
					<span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
						{liveData ? liveData.checklist.length : students.length} Members Filtered
					</span>
				</div>

				<div className="mt-10 pt-8 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-4">
					<button onClick={onClose} className="px-8 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-gray-600 transition-all">
						Discard
					</button>
					<button
						disabled={isSyncing}
						onClick={async () => {
							setIsSyncing(true);
							try {
								const clearedIds = Object.entries(checkedStates)
									.filter(([, reqs]) => Object.values(reqs).some(Boolean))
									.map(([stId]) => stId);

								if (clearedIds.length > 0) {
									await api.organizations.bulkUpdateClearance(code, clearedIds, 'CLEARED', `Bulk signed off by ${orgName}`);
								}
								onClose();
							} catch (err) {
								console.warn("Bulk clearance sync failed:", err);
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
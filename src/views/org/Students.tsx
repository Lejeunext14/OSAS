import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "flowbite-react";
import { Search, Users, UserPlus, Filter, Edit, CheckCircle2 } from "lucide-react";
import { USER_REGISTRY } from "../../services/mockRegistry";
import { REQUIREMENTS_RECORDS } from "../../services/dataMocks";
import type { User } from "../../types/auth";
import { useAuth } from "../../context/AuthContext";
import AddOrgMemberModal from "../../components/org/AddOrgMemberModal";
import BulkRequirementChecklistModal from "../../components/org/BulkRequirementChecklistModal";

const complianceClass: Record<string, string> = {
	"Complete": "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-400 dark:ring-green-500/20",
	"Missing Requirements": "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/20 dark:text-red-400 dark:ring-red-500/20",
	"For Review": "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-400 dark:ring-amber-500/20",
};

const Students: React.FC = () => {
	const navigate = useNavigate();
	const { user: currentUser } = useAuth();
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedStages, setSelectedStages] = useState<string[]>([
		"Complete",
		"Missing Requirements",
		"For Review",
	]);
	const [showAddModal, setShowAddModal] = useState(false);
	const [showBulkModal, setShowBulkModal] = useState(false);


	// Mocking compliance stages for the registry students
	const students = useMemo(() => {
		const normalizedSearch = searchTerm.toLowerCase();

		return USER_REGISTRY.filter((user) => {
			if (user.role !== "Student") return false;

			const fullName = `${user.profile.firstName ?? ""} ${user.profile.lastName ?? ""}`.toLowerCase();
			const matchesSearch =
				fullName.includes(normalizedSearch) ||
				(user.studentId?.toLowerCase().includes(normalizedSearch) ?? false) ||
				(user.profile.schoolId ?? "").toLowerCase().includes(normalizedSearch);
			
			// For mock purposes, assign a stage based on ID
			const mockStage = user.id.endsWith("1") ? "Complete" : user.id.endsWith("2") ? "Missing Requirements" : "For Review";
			const matchesStage = selectedStages.includes(mockStage);

			return matchesSearch && matchesStage;
		}).map(user => {
			const reqRecord = REQUIREMENTS_RECORDS.find(r => r.userId === user.id);
			return {
				...user,
				mockStage: user.id.endsWith("1") ? "Complete" : user.id.endsWith("2") ? "Missing Requirements" : "For Review",
				progress: reqRecord?.progress ?? 0
			};
		});
	}, [searchTerm, selectedStages]);

	const toggleStage = (stage: string) => {
		setSelectedStages((current) =>
			current.includes(stage)
				? current.filter((selected) => selected !== stage)
				: [...current, stage],
		);
	};

	const handleAddMember = (student: User) => {
		console.log("Adding member:", student);
		// In a real app, this would call an API
		setShowAddModal(false);
	};

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<Users size={160} />
				</div>
				
				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
					<div className="space-y-2 text-left">
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Organization Members</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">List of all associated student accounts</p>
					</div>
					
					<div className="flex flex-col sm:flex-row gap-4">
						<button
							type="button"
							onClick={() => setShowBulkModal(true)}
							className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 transition hover:border-primary-900/20 hover:text-primary-900 dark:hover:text-primary-400 shadow-sm"
						>
							<CheckCircle2 className="h-5 w-5" />
							Master Checklist
						</button>
						<div className="relative group">
							<div className="absolute -inset-0.5 bg-linear-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
							<button
								type="button"
								onClick={() => setShowAddModal(true)}
								className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-xl shadow-primary-900/20"
							>
								<UserPlus className="h-5 w-5" />
								Add Member
							</button>
						</div>
					</div>
				</div>

				<div className="mt-12 pt-12 border-t border-gray-100 dark:border-gray-800 flex flex-col gap-8 xl:flex-row xl:items-center xl:justify-between">
					<div className="w-full xl:max-w-2xl text-left">
						<div className="relative">
							<div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
								<Search className="h-5 w-5 text-gray-400 dark:text-gray-500" />
							</div>
							<input
								type="text"
								className="block w-full pl-14 pr-6 py-4 bg-gray-50 dark:bg-gray-800 border-none rounded-2xl text-base font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 transition-all"
								placeholder="Search members by name or student ID..."
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
							/>
						</div>
					</div>
					
					<div className="flex flex-wrap items-center gap-6">
						<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
							<Filter className="h-4 w-4" />
							Requirements Status
						</div>

						<div className="flex gap-2">
							{["Complete", "Missing Requirements", "For Review"].map((stage) => (
								<button
									key={stage}
									onClick={() => toggleStage(stage)}
									className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-200 border ${
										selectedStages.includes(stage)
											? "bg-primary-900 dark:bg-primary-400 text-white dark:text-black border-primary-900 dark:border-primary-400 shadow-md shadow-primary-900/10"
											: "bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 border-gray-100 dark:border-gray-700 hover:border-gray-200 dark:hover:border-gray-600"
									}`}
								>
									{stage}
								</button>
							))}
						</div>
					</div>
				</div>
			</Card>

			{/* Table Card */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student Identity</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Course</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student ID</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Requirements Status</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Progress</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{students.map((student) => (
								<tr 
									key={student.studentId} 
									onClick={() => navigate(`/org/students/${student.id}`)}
									className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors cursor-pointer"
								>
									<td className="whitespace-nowrap px-10 py-6">
										<div className="flex items-center gap-6">
											<div className="h-12 w-12 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-gray-500 dark:text-gray-400 font-black text-sm group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm">
												{student.profile.firstName?.[0]}{student.profile.lastName?.[0]}
											</div>
											<div>
												<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
													{student.profile.firstName} {student.profile.lastName}
												</p>
												<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Organization Member</p>
											</div>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
											{student.profile.course || "N/A"}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700 font-mono">
											{student.studentId}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className={`inline-flex rounded-2xl px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${
											complianceClass[student.mockStage] || "bg-gray-50 text-gray-700 dark:text-gray-300 ring-gray-600/20"
										}`}>
											{student.mockStage}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<div className="flex items-center gap-4 min-w-[140px]">
											<div className="flex-1 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
												<div 
													className={`h-full transition-all duration-1000 ${
														student.progress === 100 ? "bg-green-500" :
														student.progress >= 50 ? "bg-amber-500" : "bg-red-500"
													}`}
													style={{ width: `${student.progress}%` }}
												/>
											</div>
											<span className="text-[10px] font-black text-gray-900 dark:text-gray-100 w-8">
												{student.progress}%
											</span>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-right">
										<div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all">
											<Edit className="h-4 w-4" />
											Review Docs
										</div>
									</td>
								</tr>
							))}
							{students.length === 0 && (
								<tr>
									<td colSpan={5} className="px-10 py-24 text-center">
										<div className="flex flex-col items-center gap-4">
											<div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
												<Search size={40} />
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No results found</p>
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Adjust your filters and try again</p>
										</div>
									</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
			</Card>

			{/* Specialized Add Member Modal for Orgs */}
			<AddOrgMemberModal
				show={showAddModal}
				onClose={() => setShowAddModal(false)}
				onAdd={handleAddMember}
			/>

			{/* Bulk Checklist Modal */}
			<BulkRequirementChecklistModal 
				show={showBulkModal}
				onClose={() => setShowBulkModal(false)}
				orgName={currentUser?.profile.orgName || "Organization"}
				orgCode={currentUser?.profile.orgCode || ""}
			/>
		</div>
	);
};

export default Students;

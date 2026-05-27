import React, { useMemo, useState } from "react";
import { Card } from "flowbite-react";
import { AlertCircle, CheckCircle2, Search, Filter, Users } from "lucide-react";
import { USER_REGISTRY } from "../../services/mockRegistry";
import StudentRequirementsChecklist from "../../components/admin/StudentRequirementsChecklist";
import type { User } from "../../types/auth";

const RequirementsMonitoring: React.FC = () => {
	const [selectedStudent, setSelectedStudent] = useState<User | null>(null);
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedStatuses, setSelectedStatuses] = useState<string[]>(["Completed", "In Progress", "Needs Attention"]);
	
	// Use local state for records to allow live updates
	const [records, setRecords] = useState([
		{
			id: "REQ-2026-001",
			student: "Alex Burdell",
			studentId: "ST903ABC123",
			course: "BSIT",
			progress: 100,
			status: "Completed",
			updated: "Today, 9:30 AM",
			userId: "usr_st_001"
		},
		{
			id: "REQ-2026-002",
			student: "Mika Santos",
			studentId: "ST903DEF456",
			course: "BSBA-OM",
			progress: 65,
			status: "In Progress",
			updated: "Yesterday, 4:10 PM",
			userId: "usr_st_002"
		},
		{
			id: "REQ-2026-003",
			student: "Noel Garcia",
			studentId: "ST903GHI789",
			course: "BEeD",
			progress: 20,
			status: "Needs Attention",
			updated: "Today, 8:45 AM",
			userId: "usr_st_003"
		},
	]);

	const filteredRecords = useMemo(() => {
		return records.filter(record => {
			const matchesSearch = record.student.toLowerCase().includes(searchTerm.toLowerCase()) ||
				record.studentId.toLowerCase().includes(searchTerm.toLowerCase()) ||
				record.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
				record.course.toLowerCase().includes(searchTerm.toLowerCase());
			const matchesStatus = selectedStatuses.includes(record.status);
			return matchesSearch && matchesStatus;
		});
	}, [searchTerm, selectedStatuses, records]);

	const toggleStatus = (status: string) => {
		setSelectedStatuses(prev =>
			prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
		);
	};

	const handleUpdateProgress = (studentId: string, progress: number) => {
		setRecords(prev => prev.map(rec => {
			if (rec.studentId === studentId) {
				const status = progress === 100 ? "Completed" : progress > 30 ? "In Progress" : "Needs Attention";
				return { ...rec, progress, status, updated: "Just now" };
			}
			return rec;
		}));
	};

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const handleStudentClick = (record: any) => {
		const user = USER_REGISTRY.find(u => u.studentId === record.studentId);
		if (user) {
			setSelectedStudent(user);
		} else {
			// Fallback mock if not in registry
			setSelectedStudent({
				id: record.userId,
				studentId: record.studentId,
				role: "Student",
				profile: {
					firstName: record.student.split(' ')[0],
					lastName: record.student.split(' ')[1] || "",
					course: record.course,
					status: "Active"
				}
			} as User);
		}
	};

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Status Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				{[
					{ label: "Overall Progress", val: "92.4%", icon: CheckCircle2, color: "text-primary-900", bg: "bg-primary-50" },
					{ label: "Fully Completed", val: "1,142", icon: Users, color: "text-green-600", bg: "bg-green-50" },
					{ label: "Attention Required", val: "14", icon: AlertCircle, color: "text-red-600", bg: "bg-red-50" },
				].map((stat) => (
					<Card key={stat.label} className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900 cursor-pointer">
						<div className="flex items-center justify-between">
							<div className="text-left">
								<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">{stat.label}</p>
								<p className={`text-5xl font-black ${stat.color} dark:text-opacity-90 tracking-tighter`}>{stat.val}</p>
							</div>
							<div className={`p-4 rounded-2xl ${stat.bg} dark:bg-gray-800 group-hover:scale-110 transition-transform`}>
								<stat.icon className={`h-7 w-7 ${stat.color}`} />
							</div>
						</div>
					</Card>
				))}
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 flex flex-col xl:flex-row xl:items-end justify-between gap-10">
					<div className="space-y-8 flex-1">
						<div className="text-left">
							<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-none">Requirements Tracker</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-3">Real-time registrar check status</p>
						</div>

						<div className="relative max-w-2xl">
							<div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
								<Search className="h-5 w-5 text-gray-400 dark:text-gray-500" />
							</div>
							<input
								type="text"
								placeholder="Search references, names, or accounts..."
								className="block w-full pl-14 pr-6 py-4 bg-gray-50 dark:bg-gray-800 border-none rounded-2xl text-base font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 transition-all"
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
							/>
						</div>
					</div>

					<div className="flex flex-col sm:flex-row items-stretch gap-6">
						<div className="flex flex-col justify-end gap-3 text-left">
							<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-1">
								<Filter size={12} />
								Status Filter
							</div>
							<div className="flex gap-2">
								{["Completed", "In Progress", "Needs Attention"].map(status => (
									<button
										key={status}
										onClick={() => toggleStatus(status)}
										className={`px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border ${selectedStatuses.includes(status)
												? "bg-primary-900 text-white border-primary-900 shadow-lg shadow-primary-900/10"
												: "bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-500 border-transparent hover:border-gray-200 dark:hover:border-gray-600"
											}`}
									>
										{status}
									</button>
								))}
							</div>
						</div>
					</div>
				</div>

				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Reference</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Student Name</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Course</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Completion</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Last Update</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{filteredRecords.map((record) => (
								<tr
									key={record.id}
									onClick={() => handleStudentClick(record)}
									className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors cursor-pointer"
								>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="text-xs font-bold text-gray-400 dark:text-gray-500 font-mono tracking-tighter">
											#{record.id}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors">
												{record.student}
											</p>
											<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1 font-mono">
												{record.studentId}
											</p>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-sm font-bold text-gray-700 dark:text-gray-300 tracking-tight uppercase">
										{record.course}
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<div className="flex items-center gap-4 min-w-[140px]">
											<div className="flex-1 h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
												<div
													className={`h-full rounded-full transition-all duration-1000 ${record.progress === 100 ? 'bg-green-500' :
															record.progress > 50 ? 'bg-amber-500' : 'bg-red-500'
														}`}
													style={{ width: `${record.progress}%` }}
												/>
											</div>
											<span className={`text-[10px] font-black uppercase tracking-widest ${record.progress === 100 ? 'text-green-600' :
													record.progress > 50 ? 'text-amber-600' : 'text-red-600'
												}`}>
												{record.progress}%
											</span>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
										{record.updated}
									</td>
								</tr>
							))}
							{filteredRecords.length === 0 && (
								<tr>
									<td colSpan={5} className="px-10 py-24 text-center">
										<div className="flex flex-col items-center gap-4">
											<div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
												<Search size={40} />
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No results found</p>
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Try adjusting your search or filters</p>
										</div>
									</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
			</Card>

			{/* Shared Checklist Modal */}
			<StudentRequirementsChecklist
				student={selectedStudent}
				onClose={() => setSelectedStudent(null)}
				onUpdate={handleUpdateProgress}
			/>
		</div>
	);
};

export default RequirementsMonitoring;

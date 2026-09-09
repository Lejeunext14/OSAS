import React, { useState, useEffect } from "react";
import { Card, Button } from "flowbite-react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Building2, CheckCircle2, ChevronRight, Clock3, FileText, Users, Download, CalendarDays } from "lucide-react";
import { api, type ReportsSummaryResponse } from "../../services/api";
import CustomModal from "../../components/shared/CustomModal";
import ManualEnrollmentWizard from "../../components/admin/ManualEnrollmentWizard";
import PieChart from "../../components/shared/PieChart";
import { DASHBOARD_ACTIVITY } from "../../services/dataMocks";

const AdminOverview: React.FC = () => {
	const navigate = useNavigate();
	const [showEnrollModal, setShowEnrollModal] = useState(false);
	const [showExportModal, setShowExportModal] = useState(false);
	const [showValidationModal, setShowValidationModal] = useState(false);
	const [showRulebookModal, setShowRulebookModal] = useState(false);
	const [selectedActivity, setSelectedActivity] = useState<typeof DASHBOARD_ACTIVITY[0] | null>(null);
	const [liveReport, setLiveReport] = useState<ReportsSummaryResponse | null>(null);
	const [orgCount, setOrgCount] = useState<number | null>(null);
	const [reportLoading, setReportLoading] = useState(true);
	const [reportError, setReportError] = useState<string | null>(null);
	const [isExporting, setIsExporting] = useState(false);
	const [exportError, setExportError] = useState<string | null>(null);

	const handleSasExport = async () => {
		setExportError(null);
		setIsExporting(true);
		try {
			await api.reports.exportXlsx();
			setShowExportModal(false);
		} catch (err) {
			setExportError(err instanceof Error ? err.message : "Export failed");
		} finally {
			setIsExporting(false);
		}
	};

	useEffect(() => {
		const loadReport = async () => {
			setReportLoading(true);
			setReportError(null);
			try {
				const [summary, orgs] = await Promise.all([
					api.reports.getSummary(),
					api.organizations.getAll(),
				]);
				if (summary) {
					setLiveReport(summary);
				}
				setOrgCount(orgs?.length ?? 0);
			} catch (err) {
				setReportError(err instanceof Error ? err.message : "Could not load dashboard summary");
			} finally {
				setReportLoading(false);
			}
		};
		loadReport();
	}, []);

	const statPlaceholder = reportLoading ? "…" : "—";
	const statTrend = reportLoading ? "Loading live data…" : "Unavailable";

	const studentDistribution = [
		{ label: "BSIT", value: liveReport?.departmentStats?.['BSIT']?.total ?? 0, color: "#1e3a8a" },
		{ label: "BSBA-OM", value: liveReport?.departmentStats?.['BSBA-OM']?.total ?? 0, color: "#2563eb" },
		{ label: "BEeD", value: liveReport?.departmentStats?.['BEEd']?.total ?? 0, color: "#10b981" },
		{ label: "BSBA-FM", value: liveReport?.departmentStats?.['BSBA-FM']?.total ?? 0, color: "#f59e0b" },
	];

	const completionStatus = [
		{ label: "Fully Completed", value: liveReport?.completedCount ?? 0, color: "#10b981" },
		{ label: "Partially Cleared", value: liveReport?.inProgressCount ?? 0, color: "#f59e0b" },
	];

	const hasDistribution = liveReport !== null && studentDistribution.some((d) => d.value > 0);
	const hasCompletion = liveReport !== null && completionStatus.some((d) => d.value > 0);

	const stats = [
		{ 
			title: "Total Students", 
			value: liveReport ? String(liveReport.totalStudents) : statPlaceholder, 
			icon: Users, 
			color: "text-blue-600",
			bg: "bg-blue-50",
			trend: liveReport ? `Active Term: ${liveReport.activeTerm}` : statTrend,
			target: "/admin/students"
		},
		{ 
			title: "Active Organizations", 
			value: orgCount !== null ? String(orgCount) : statPlaceholder, 
			icon: Building2, 
			color: "text-primary-900",
			bg: "bg-primary-50",
			trend: orgCount !== null ? `${orgCount} registered groups` : statTrend,
			target: "/admin/organizations"
		},
		{ 
			title: "Cleared Students", 
			value: liveReport ? String(liveReport.completedCount) : statPlaceholder, 
			icon: FileText, 
			color: "text-green-600",
			bg: "bg-green-50",
			trend: liveReport ? `${liveReport.completedCount} of ${liveReport.totalStudents} cleared` : statTrend,
			target: "/admin/report"
		},
	];

	return (
		<div className="relative">
			<div className="space-y-12 animate-in fade-in duration-500">
				{reportError ? (
					<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5">
						<AlertTriangle size={20} />
						<p className="text-sm font-bold">{reportError}</p>
					</div>
				) : null}
				{/* Stats Grid */}
				<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
					{stats.map((stat) => (
						<Card 
							key={stat.title} 
							className="relative overflow-hidden border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900 cursor-pointer"
							onClick={() => navigate(stat.target)}
						>
							<div className={`absolute top-0 right-0 -mr-4 -mt-4 w-32 h-32 rounded-full ${stat.bg} dark:bg-primary-900/10 opacity-50 group-hover:scale-110 transition-transform duration-500`} />
							<div className="relative z-10 p-4">
								<div className="flex items-center gap-4 mb-4 text-left">
									<div className={`p-3 rounded-xl ${stat.bg} dark:bg-primary-900/20`}>
										<stat.icon className={`h-6 w-6 ${stat.color} dark:text-primary-400`} />
									</div>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none">
										{stat.title}
									</p>
								</div>
								<div className="flex items-baseline gap-2 text-left">
									<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{stat.value}</p>
								</div>
								<p className="mt-3 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-tighter text-left">
									{stat.trend}
								</p>
							</div>
						</Card>
					))}
				</div>

				<div className="grid grid-cols-1 gap-10 xl:grid-cols-3">
					{/* Operations Card */}
					<div className="xl:col-span-2 space-y-10">
						<Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
							<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-10 text-left">
								<div>
									<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Admin Operations</h2>
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1.5">Real-time campus status</p>
								</div>
								<div className="flex items-center gap-2">
									<div className="flex -space-x-2">
										{[1, 2, 3].map((i) => (
											<div key={i} className="w-10 h-10 rounded-full border-2 border-white dark:border-gray-800 bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-[10px] font-bold text-gray-500 shadow-sm">
												{String.fromCharCode(64 + i)}
											</div>
										))}
									</div>
									<span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-2">
										+4 active
									</span>
								</div>
							</div>

							<div className="grid grid-cols-1 gap-8 sm:grid-cols-3 text-left">
								<div className="p-8 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-green-100 dark:hover:border-green-900/30 hover:bg-green-50/30 dark:hover:bg-green-900/10 transition-all duration-300 cursor-pointer" onClick={() => navigate("/admin/students")}>
									<div className="flex items-center justify-between mb-6">
										<CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-500" />
										<span className="text-[10px] font-black text-green-600 dark:text-green-500 uppercase tracking-widest bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full">Good</span>
									</div>
									<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">91%</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Requirements completion</p>
									<div className="mt-6 h-2 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
										<div className="h-full bg-green-500 rounded-full" style={{ width: '91%' }} />
									</div>
								</div>

								<div className="p-8 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-amber-100 dark:hover:border-amber-900/30 hover:bg-amber-50/30 dark:hover:bg-amber-900/10 transition-all duration-300 cursor-pointer" onClick={() => navigate("/admin/students")}>
									<div className="flex items-center justify-between mb-6">
										<Clock3 className="h-8 w-8 text-amber-600 dark:text-amber-500" />
										<span className="text-[10px] font-black text-amber-600 dark:text-amber-500 uppercase tracking-widest bg-amber-50 dark:bg-amber-900/20 px-3 py-1 rounded-full">Avg</span>
									</div>
									<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">2.4h</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Review speed</p>
									<div className="mt-6 flex gap-1.5">
										{[1, 2, 3, 4, 5].map((i) => (
											<div key={i} className={`h-2 flex-1 rounded-full ${i <= 3 ? 'bg-amber-400' : 'bg-gray-100 dark:bg-gray-700'}`} />
										))}
									</div>
								</div>

								<div className="p-8 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-700 group hover:border-red-100 dark:hover:border-red-900/30 hover:bg-red-50/30 dark:hover:bg-red-900/10 transition-all duration-300">
									<div className="flex items-center justify-between mb-6">
										<AlertTriangle className="h-8 w-8 text-red-600 dark:text-red-500" />
										<span className="text-[10px] font-black text-red-600 dark:text-red-500 uppercase tracking-widest bg-red-50 dark:bg-red-900/20 px-3 py-1 rounded-full">Alert</span>
									</div>
									<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">3</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">Pending items</p>
									<button 
										className="mt-6 text-[10px] font-black text-red-600 dark:text-red-400 uppercase tracking-widest hover:underline text-left"
										onClick={() => navigate("/admin/students")}
									>
										View details &rarr;
									</button>
								</div>
							</div>
						</Card>

						{/* Distribution Grid */}
						<div className="grid grid-cols-1 md:grid-cols-2 gap-8">
							<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 text-left hover:shadow-md transition-all">
								<div className="mb-10">
									<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Program Distribution</h2>
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1.5">Enrollment by academic program</p>
								</div>
								{hasDistribution ? (
									<PieChart data={studentDistribution} size={200} />
								) : (
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest text-center py-10">
										{reportLoading ? "Loading…" : "No distribution data available for the active term."}
									</p>
								)}
							</Card>

							<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 text-left hover:shadow-md transition-all">
								<div className="mb-10">
									<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Requirements Status</h2>
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1.5">Overall completion progress</p>
								</div>
								{hasCompletion ? (
									<PieChart data={completionStatus} size={200} />
								) : (
									<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest text-center py-10">
										{reportLoading ? "Loading…" : "No completion data available for the active term."}
									</p>
								)}
							</Card>
						</div>

						{/* Quick Actions */}
						<div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
							<button 
								className="flex items-center justify-between p-10 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:border-primary-200 dark:hover:border-primary-800 hover:shadow-md transition-all duration-300 group text-left w-full"
								onClick={() => setShowEnrollModal(true)}
							>
								<div className="flex items-center gap-6">
									<div className="p-5 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 group-hover:scale-110 transition-transform">
										<Users size={32} />
									</div>
									<div>
										<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Add Student</p>
										<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Create student record</p>
									</div>
								</div>
								<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-colors">
									<ChevronRight size={20} />
								</div>
							</button>

							<button 
								className="flex items-center justify-between p-10 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:border-blue-200 dark:hover:border-blue-800 hover:shadow-md transition-all duration-300 group text-left w-full"
								onClick={() => navigate("/admin/calendar")}
							>
								<div className="flex items-center gap-6">
									<div className="p-5 rounded-2xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
										<CalendarDays size={32} />
									</div>
									<div>
										<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Campus Calendar</p>
										<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Event schedules</p>
									</div>
								</div>
								<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-blue-600 dark:group-hover:bg-blue-400 group-hover:text-white dark:group-hover:text-black transition-colors">
									<ChevronRight size={20} />
								</div>
							</button>

							<button 
								className="flex items-center justify-between p-10 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:border-green-200 dark:hover:border-green-800 hover:shadow-md transition-all duration-300 group text-left w-full"
								onClick={() => setShowValidationModal(true)}
							>
								<div className="flex items-center gap-6">
									<div className="p-5 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform">
										<CheckCircle2 size={32} />
									</div>
									<div>
										<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Validation</p>
										<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">SAS verification</p>
									</div>
								</div>
								<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-green-600 dark:group-hover:bg-green-400 group-hover:text-white dark:group-hover:text-black transition-colors">
									<ChevronRight size={20} />
								</div>
							</button>

							<button 
								className="flex items-center justify-between p-10 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm hover:border-amber-200 dark:hover:border-amber-800 hover:shadow-md transition-all duration-300 group text-left w-full"
								onClick={() => setShowRulebookModal(true)}
							>
								<div className="flex items-center gap-6">
									<div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
										<FileText size={32} />
									</div>
									<div>
										<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Rulebook</p>
										<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Student guidelines</p>
									</div>
								</div>
								<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 group-hover:bg-amber-600 dark:group-hover:bg-amber-400 group-hover:text-white dark:group-hover:text-black transition-colors">
									<ChevronRight size={20} />
								</div>
							</button>
						</div>
					</div>

					{/* Activity Feed */}
					<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 self-start">
						<div className="flex items-center justify-between mb-10 text-left">
							<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Recent</h2>
							<button 
								className="text-xs font-black text-primary-900 dark:text-primary-400 uppercase tracking-widest hover:underline"
								onClick={() => navigate("/admin/report")}
							>
								View all
							</button>
						</div>
						<div className="space-y-10 text-left">
							{DASHBOARD_ACTIVITY.map((item, idx) => (
								<div 
									key={item.id} 
									className="relative group cursor-pointer"
									onClick={() => setSelectedActivity(item)}
								>
									{idx !== DASHBOARD_ACTIVITY.length - 1 && (
										<div className="absolute top-12 left-3 -ml-px h-full w-0.5 bg-gray-100 dark:bg-gray-800 group-hover:bg-primary-100 dark:group-hover:bg-primary-900/30 transition-colors" />
									)}
									<div className="flex gap-8">
										<div className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full bg-primary-50 dark:bg-primary-900/20 ring-12 ring-white dark:ring-gray-900 group-hover:scale-110 transition-transform mt-1.5">
											<div className="h-2 w-2 rounded-full bg-primary-900 dark:bg-primary-400" />
										</div>
										<div className="flex-1">
											<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{item.title}</p>
											<p className="text-sm text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{item.detail}</p>
											<p className="mt-4 text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest flex items-center gap-2">
												<Clock3 size={14} />
												{item.time}
											</p>
										</div>
									</div>
								</div>
							))}
						</div>
					</Card>
				</div>
			</div>

			{/* Shared Enrollment Wizard */}
			<ManualEnrollmentWizard 
				show={showEnrollModal} 
				onClose={() => setShowEnrollModal(false)}
				onComplete={() => {
					setShowEnrollModal(false);
					navigate("/admin/students");
				}}
			/>

			{/* Export Audit Modal - Uses Shared CustomModal */}
			<CustomModal 
				show={showExportModal} 
				onClose={() => setShowExportModal(false)} 
				title="Export History"
				subtitle="System Logs"
				icon={Download}
				iconColor="text-green-600"
			>
				<div className="text-center space-y-8">
					<p className="text-sm text-gray-500 dark:text-gray-400">
						Select the format for the system report encompassing all requirements states.
					</p>
					<div className="grid grid-cols-2 gap-4">
						<button 
							className="p-6 rounded-2xl border border-gray-100 dark:border-gray-800 hover:border-primary-900 dark:hover:border-primary-400 transition-all group bg-white dark:bg-gray-800"
							onClick={() => { setShowExportModal(false); alert("PDF Report generation started. Your download will begin shortly."); }}
						>
							<FileText className="h-8 w-8 mx-auto mb-3 text-gray-400 group-hover:text-primary-900 dark:group-hover:text-primary-400" />
							<p className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">PDF Report</p>
						</button>
						<button 
							className="p-6 rounded-2xl border border-gray-100 dark:border-gray-800 hover:border-green-600 dark:hover:border-green-400 transition-all group bg-white dark:bg-gray-800"
							onClick={handleSasExport}
							disabled={isExporting}
						>
							<Download className="h-8 w-8 mx-auto mb-3 text-gray-400 group-hover:text-green-600 dark:group-hover:text-green-400" />
							<p className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-300">
								{isExporting ? "Exporting…" : "Excel Report"}
							</p>
						</button>
					</div>
					{exportError && (
						<p className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-widest mt-4">
							{exportError}
						</p>
					)}
				</div>
			</CustomModal>

			{/* Activity Detail Modal - Uses Shared CustomModal */}
			{selectedActivity && (
				<CustomModal 
					show={!!selectedActivity} 
					onClose={() => setSelectedActivity(null)} 
					title="Activity Log"
					subtitle="System Event"
					icon={Clock3}
				>
					<div className="space-y-6 text-left">
						<div className="p-6 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700">
							<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{selectedActivity.title}</p>
							<p className="text-sm text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{selectedActivity.detail}</p>
						</div>
						<div className="flex justify-between items-center px-2">
							<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{selectedActivity.time}</p>
						</div>
						<Button 
							color="dark" 
							className="w-full bg-primary-900 hover:bg-black rounded-xl" 
							onClick={() => { navigate(selectedActivity.target); setSelectedActivity(null); }}
						>
							Go to Source &rarr;
						</Button>
					</div>
				</CustomModal>
			)}

			{/* Student Affairs and Services status modal */}
			<CustomModal 
				show={showValidationModal} 
				onClose={() => setShowValidationModal(false)} 
				title="Student Affairs and Services"
				subtitle="System Status"
				icon={CheckCircle2}
			>
				<div className="space-y-8 text-left">
					<div className="p-6 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/30">
						<p className="text-sm font-bold text-blue-900 dark:text-blue-300 leading-relaxed">
							The Student Affairs and Services system is currently synchronized with the central registrar database.
							All automated checks are running optimally.
						</p>
					</div>
					<div className="space-y-4">
						<h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">System Checklist</h4>
						{[
							"Student Identity Verification",
							"Academic Record Linkage",
							"Financial Clear-through",
							"Office Data Sync"
						].map(item => (
							<div key={item} className="flex items-center gap-3">
								<div className="h-2 w-2 rounded-full bg-green-500" />
								<span className="text-sm font-bold text-gray-700 dark:text-gray-300">{item}</span>
							</div>
						))}
					</div>
					<Button 
						color="dark" 
						className="w-full bg-primary-900 hover:bg-black rounded-xl uppercase text-[10px] font-black tracking-widest h-12"
						onClick={() => setShowValidationModal(false)}
					>
						Close Portal
					</Button>
				</div>
			</CustomModal>

			{/* Student handbook modal */}
			<CustomModal 
				show={showRulebookModal} 
				onClose={() => setShowRulebookModal(false)} 
				title="Student Handbook"
				subtitle="Manuals & Guidelines"
				icon={FileText}
			>
				<div className="space-y-8 text-left">
					<div className="grid grid-cols-1 gap-4">
						{[
							{ title: "Academic Integrity", size: "2.4MB", type: "PDF" },
							{ title: "Student Code of Conduct", size: "1.8MB", type: "PDF" },
							{ title: "Student Organization Handbook", size: "3.1MB", type: "PDF" },
							{ title: "Clearance Procedures", size: "0.9MB", type: "PDF" }
						].map(doc => (
							<button key={doc.title} className="p-6 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 hover:border-primary-900 transition-all flex items-center justify-between group">
								<div className="flex items-center gap-4">
									<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-700 text-gray-400 group-hover:text-primary-900 transition-colors">
										<FileText size={20} />
									</div>
									<div>
										<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{doc.title}</p>
										<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{doc.size} • {doc.type}</p>
									</div>
								</div>
								<Download size={18} className="text-gray-300 group-hover:text-primary-900 transition-colors" />
							</button>
						))}
					</div>
				</div>
			</CustomModal>
		</div>
	);
};

export default AdminOverview;

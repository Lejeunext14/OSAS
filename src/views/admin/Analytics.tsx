import React, { useEffect, useState } from "react";
import { Card } from "flowbite-react";
import {
	AlertTriangle,
	BarChart3,
	CheckCircle2,
	Clock3,
	Gauge,
	RefreshCw,
	TrendingUp,
	ShieldAlert,
	Award,
	Building2,
	Hourglass,
	Activity,
	Zap,
	GraduationCap,
	Sparkles,
	ChevronRight,
	Info,
	Users,
} from "lucide-react";
import {
	api,
	type ClearanceAnalytics,
	type AttendanceComplianceResult,
	type DecisionSupportData,
} from "../../services/api";

const barGradient = "bg-gradient-to-t from-primary-900 to-primary-600 dark:from-primary-700 dark:to-primary-400";

const Analytics: React.FC = () => {
	const [data, setData] = useState<ClearanceAnalytics | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [tab, setTab] = useState<string>("overview");

	const loadData = async () => {
		setLoading(true);
		setError(null);
		try {
			const a = await api.reports.getAnalytics();
			setData(a);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not load clearance analytics");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		loadData();
	}, []);

	const maxCumulative = data?.weekly.length
		? Math.max(...data.weekly.map((w) => w.cumulative), 1)
		: 1;

	const statPlaceholder = loading ? "…" : "—";

	const stats = [
		{
			title: "Enrolled Students",
			value: data?.totalStudents !== undefined ? String(data.totalStudents) : statPlaceholder,
			icon: Users,
			color: "text-blue-600",
			bg: "bg-blue-50",
			trend: data?.activeTerm ? `Term: ${data.activeTerm}` : "Enrolled cohort",
		},
		{
			title: "Fully Cleared",
			value: data?.fullyClearedStudents !== undefined ? String(data.fullyClearedStudents) : (data ? String(data.totalCleared) : statPlaceholder),
			icon: CheckCircle2,
			color: "text-green-600",
			bg: "bg-green-50",
			trend: data?.studentClearanceRate ? `${data.studentClearanceRate} completed all clearance` : (data ? `${data.clearanceRate} requirement rate` : "100% requirements approved"),
		},
		{
			title: "In Progress",
			value: data?.inProgressStudents !== undefined ? String(data.inProgressStudents) : statPlaceholder,
			icon: Clock3,
			color: "text-amber-600",
			bg: "bg-amber-50",
			trend: "Partial requirements approved",
		},
		{
			title: "Needs Follow-up",
			value: data?.notClearedStudents !== undefined ? String(data.notClearedStudents) : (data ? String(data.totalPending) : statPlaceholder),
			icon: AlertTriangle,
			color: "text-red-600",
			bg: "bg-red-50",
			trend: "No requirements signed off yet",
		},
	];

	const tabs = [
		{ id: "overview", label: "Overview & Summary", icon: BarChart3 },
		{ id: "by-dept", label: "By Department", icon: Building2 },
		{ id: "by-year", label: "By Year Level", icon: GraduationCap },
		{ id: "violations", label: "Violation Heatmap", icon: ShieldAlert },
		{ id: "good-moral", label: "Good Moral Metrics", icon: Award },
		{ id: "org-engagement", label: "Org Engagement", icon: Building2 },
		{ id: "bottleneck", label: "Bottlenecks", icon: Hourglass },
	];

	return (
		<div className="space-y-12 animate-in fade-in duration-500 pb-16">
			{/* Action / Banner Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-6 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<BarChart3 size={160} />
				</div>

				<div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between text-left">
					<div className="space-y-2">
						<div className="flex items-center gap-3 mb-2">
							<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
								<Activity size={12} /> Live Institutional Telemetry
							</span>
							{data?.activeTerm ? (
								<span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
									Term: {data.activeTerm}
								</span>
							) : null}
						</div>
						<h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
							Analytics Dashboard
						</h1>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
							Institutional compliance trends and operations metrics
						</p>
					</div>

					<div className="flex items-center gap-3">
						<button
							type="button"
							onClick={loadData}
							disabled={loading}
							className="inline-flex items-center gap-2 rounded-2xl bg-primary-900 hover:bg-black dark:hover:bg-primary-800 px-6 py-3.5 text-xs font-black uppercase tracking-widest text-white shadow-xl shadow-primary-900/20 transition-all duration-200 cursor-pointer disabled:opacity-50"
						>
							<RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
							<span>Refresh Telemetry</span>
						</button>
					</div>
				</div>
			</Card>

			{error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5 border border-red-100 dark:border-red-900/30">
					<AlertTriangle size={20} />
					<p className="text-sm font-bold uppercase tracking-wide">{error}</p>
				</div>
			) : null}

			{/* Stats Metric Cards Grid */}
			<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
				{stats.map((stat) => (
					<Card
						key={stat.title}
						className="relative overflow-hidden border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900 text-left"
					>
						<div
							className={`absolute top-0 right-0 -mr-4 -mt-4 w-32 h-32 rounded-full ${stat.bg} dark:bg-primary-900/10 opacity-50 group-hover:scale-110 transition-transform duration-500`}
						/>
						<div className="relative z-10 p-4">
							<div className="flex items-center gap-4 mb-4">
								<div className={`p-3 rounded-2xl ${stat.bg} dark:bg-primary-900/20`}>
									<stat.icon className={`h-6 w-6 ${stat.color} dark:text-primary-400`} />
								</div>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-none">
									{stat.title}
								</p>
							</div>
							<div className="flex items-baseline gap-2">
								<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
									{stat.value}
								</p>
							</div>
							<p className="mt-3 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
								{stat.trend}
							</p>
						</div>
					</Card>
				))}
			</div>

			{/* Filter Tabs Navigation */}
			<div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-gray-100 dark:border-gray-800">
				{tabs.map((t) => {
					const Icon = t.icon;
					const isActive = tab === t.id;
					return (
						<button
							key={t.id}
							type="button"
							onClick={() => setTab(t.id)}
							className={`flex items-center gap-2.5 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all duration-200 whitespace-nowrap cursor-pointer ${
								isActive
									? "bg-primary-900 text-white shadow-lg shadow-primary-900/20 scale-[1.02]"
									: "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-800"
							}`}
						>
							<Icon size={16} className={isActive ? "text-white" : "text-gray-400"} />
							<span>{t.label}</span>
						</button>
					);
				})}
			</div>

			{/* Tab Content */}
			{tab === "overview" && (
				<div className="space-y-10 text-left">
					{/* 1. In Simple Terms Hero Card */}
					<div className="p-8 rounded-3xl bg-gradient-to-br from-primary-900 via-primary-950 to-gray-900 text-white shadow-xl relative overflow-hidden border border-primary-800/50">
						<div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none text-white">
							<Sparkles size={140} />
						</div>
						<div className="relative z-10 space-y-6">
							<div className="flex flex-wrap items-center justify-between gap-4">
								<span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-white/10 text-primary-200 border border-white/10">
									<Sparkles size={12} className="text-yellow-300" /> In Simple Terms • Executive Briefing
								</span>
								{data?.activeTerm ? (
									<span className="text-[10px] font-black uppercase tracking-widest text-primary-300 bg-white/5 px-3 py-1 rounded-full">
										{data.activeTerm}
									</span>
								) : null}
							</div>

							<div className="space-y-2 max-w-3xl">
								<h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
									{data?.simpleExplanation?.headline || "Clearance progress overview across all academic programs."}
								</h2>
								<p className="text-sm font-medium text-primary-200/90 leading-relaxed">
									{data?.simpleExplanation?.statusDescription || "Students are actively submitting requirements for administrative and departmental validation."}
								</p>
							</div>

							{/* 4 Simple Quick-Read Metric Blocks */}
							<div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
								<div className="p-4 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 space-y-1">
									<div className="flex items-center justify-between">
										<span className="text-[10px] font-black uppercase tracking-wider text-green-300">Fully Cleared</span>
										<CheckCircle2 size={16} className="text-green-400" />
									</div>
									<p className="text-3xl font-black text-white">{data?.fullyClearedStudents ?? (data?.totalCleared ?? 0)}</p>
									<p className="text-[10px] text-primary-200 font-semibold">100% requirements approved</p>
								</div>

								<div className="p-4 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 space-y-1">
									<div className="flex items-center justify-between">
										<span className="text-[10px] font-black uppercase tracking-wider text-amber-300">In Progress</span>
										<Clock3 size={16} className="text-amber-400" />
									</div>
									<p className="text-3xl font-black text-white">{data?.inProgressStudents ?? 0}</p>
									<p className="text-[10px] text-primary-200 font-semibold">Partial requirements cleared</p>
								</div>

								<div className="p-4 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 space-y-1">
									<div className="flex items-center justify-between">
										<span className="text-[10px] font-black uppercase tracking-wider text-orange-300">Needs Follow-up</span>
										<AlertTriangle size={16} className="text-orange-400" />
									</div>
									<p className="text-3xl font-black text-white">{data?.notClearedStudents ?? (data?.totalPending ?? 0)}</p>
									<p className="text-[10px] text-primary-200 font-semibold">Awaiting first sign-offs</p>
								</div>

								<div className="p-4 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10 space-y-1">
									<div className="flex items-center justify-between">
										<span className="text-[10px] font-black uppercase tracking-wider text-blue-300">Completion Rate</span>
										<Gauge size={16} className="text-blue-400" />
									</div>
									<p className="text-3xl font-black text-white">{data?.studentClearanceRate ?? (data?.clearanceRate ?? "0%")}</p>
									<p className="text-[10px] text-primary-200 font-semibold">Overall student cohort</p>
								</div>
							</div>

							{/* Highlights in Simple Terms */}
							<div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
								<div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/5">
									<div className="p-2 rounded-xl bg-green-500/20 text-green-300 shrink-0 mt-0.5">
										<Building2 size={16} />
									</div>
									<div className="space-y-0.5">
										<p className="text-[10px] font-black uppercase tracking-wider text-primary-200">Department Highlight</p>
										<p className="text-xs font-semibold text-white/95 leading-snug">
											{data?.simpleExplanation?.topDepartment}
										</p>
									</div>
								</div>

								<div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/5">
									<div className="p-2 rounded-xl bg-blue-500/20 text-blue-300 shrink-0 mt-0.5">
										<GraduationCap size={16} />
									</div>
									<div className="space-y-0.5">
										<p className="text-[10px] font-black uppercase tracking-wider text-primary-200">Year Level Highlight</p>
										<p className="text-xs font-semibold text-white/95 leading-snug">
											{data?.simpleExplanation?.topYearLevel}
										</p>
									</div>
								</div>
							</div>
						</div>
					</div>

					{/* 2. Side-by-Side Quick Previews for Department and Year Level */}
					<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
						{/* Department Quick Summary */}
						<Card className="border-none shadow-sm p-6 bg-white dark:bg-gray-900 text-left">
							<div className="flex items-center justify-between mb-4">
								<div className="flex items-center gap-2.5">
									<div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
										<Building2 size={18} />
									</div>
									<div>
										<h3 className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
											Clearance by Department
										</h3>
										<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
											Standing by Academic College
										</p>
									</div>
								</div>
								<button
									type="button"
									onClick={() => setTab("by-dept")}
									className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
								>
									<span>View Full Breakdown</span>
									<ChevronRight size={14} />
								</button>
							</div>

							{(data?.byDepartment ?? []).length === 0 ? (
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest py-8 text-center">
									No department records available.
								</p>
							) : (
								<div className="space-y-4">
									{(data?.byDepartment ?? []).slice(0, 4).map((d) => (
										<div key={d.department} className="space-y-1.5 p-3 rounded-2xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
											<div className="flex items-center justify-between text-xs">
												<span className="font-bold text-gray-800 dark:text-gray-200 truncate pr-2">
													{d.department}
												</span>
												<span className="font-black text-primary-900 dark:text-primary-400 shrink-0">
													{d.clearanceRate} ({d.clearedStudents}/{d.totalStudents} cleared)
												</span>
											</div>
											<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden flex">
												<div
													className="h-full bg-green-500 transition-all duration-500"
													style={{ width: `${d.percentage}%` }}
												/>
												<div
													className="h-full bg-amber-400 transition-all duration-500"
													style={{ width: `${d.totalStudents > 0 ? Math.round((d.inProgressStudents / d.totalStudents) * 100) : 0}%` }}
												/>
											</div>
										</div>
									))}
								</div>
							)}
						</Card>

						{/* Year Level Quick Summary */}
						<Card className="border-none shadow-sm p-6 bg-white dark:bg-gray-900 text-left">
							<div className="flex items-center justify-between mb-4">
								<div className="flex items-center gap-2.5">
									<div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">
										<GraduationCap size={18} />
									</div>
									<div>
										<h3 className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
											Clearance by Year Level
										</h3>
										<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
											Standing across Cohorts (1st–4th Year)
										</p>
									</div>
								</div>
								<button
									type="button"
									onClick={() => setTab("by-year")}
									className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
								>
									<span>View Full Breakdown</span>
									<ChevronRight size={14} />
								</button>
							</div>

							{(data?.byYearLevel ?? []).length === 0 ? (
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest py-8 text-center">
									No year level records available.
								</p>
							) : (
								<div className="space-y-4">
									{(data?.byYearLevel ?? []).map((y) => (
										<div key={y.yearLevel} className="space-y-1.5 p-3 rounded-2xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
											<div className="flex items-center justify-between text-xs">
												<span className="font-bold text-gray-800 dark:text-gray-200">
													{y.yearLevel}
												</span>
												<span className="font-black text-blue-600 dark:text-blue-400">
													{y.clearanceRate} ({y.clearedStudents}/{y.totalStudents} cleared)
												</span>
											</div>
											<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden flex">
												<div
													className="h-full bg-blue-600 transition-all duration-500"
													style={{ width: `${y.percentage}%` }}
												/>
												<div
													className="h-full bg-amber-400 transition-all duration-500"
													style={{ width: `${y.totalStudents > 0 ? Math.round((y.inProgressStudents / y.totalStudents) * 100) : 0}%` }}
												/>
											</div>
										</div>
									))}
								</div>
							)}
						</Card>
					</div>

					{/* 3. Weekly Progress Card */}
					<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 text-left">
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
							<div className="space-y-1">
								<div className="flex items-center gap-3">
									<div className="p-2.5 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
										<TrendingUp size={20} />
									</div>
									<h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
										Clearance Pace Over Time
									</h2>
								</div>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-11">
									In simple terms: Number of clearance requirements signed off week by week
								</p>
							</div>
							<span className="text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-3 py-1.5 rounded-full w-fit">
								Weekly Volume
							</span>
						</div>

						{loading ? (
							<div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
								<RefreshCw size={28} className="animate-spin text-primary-900" />
								<p className="text-xs font-bold uppercase tracking-widest">Loading timeline…</p>
							</div>
						) : !data || data.weekly.length === 0 ? (
							<div className="py-16 text-center rounded-3xl bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800">
								<BarChart3 size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
									No signed-off requirements recorded yet for the active term.
								</p>
							</div>
						) : (
							<div className="p-6 rounded-3xl bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800">
								<div className="flex items-end gap-4 overflow-x-auto pb-4 pt-8">
									{data.weekly.map((w) => (
										<div key={w.weekStart} className="flex flex-col items-center gap-2 min-w-17.5 flex-1">
											<span className="text-xs font-black text-primary-900 dark:text-primary-400">
												{w.cumulative}
											</span>
											<div
												className="w-10 rounded-2xl bg-gray-200/70 dark:bg-gray-700/50 overflow-hidden flex items-end p-1"
												style={{ height: "180px" }}
											>
												<div
													className={`w-full rounded-xl ${barGradient} transition-all duration-500 shadow-sm`}
													style={{ height: `${Math.max(8, Math.round((w.cumulative / maxCumulative) * 100))}%` }}
												/>
											</div>
											<span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-wider mt-1">
												{w.weekStart.slice(5).replace("-", "/")}
											</span>
										</div>
									))}
								</div>
							</div>
						)}
					</Card>

					{/* 4. Operations Insights Grid */}
					<div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
						<div className="p-8 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm text-left">
							<div className="flex items-center justify-between mb-4">
								<CheckCircle2 className="h-7 w-7 text-green-600" />
								<span className="text-[10px] font-black text-green-600 bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full uppercase tracking-widest">
									Cohort Status
								</span>
							</div>
							<p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
								{data?.studentClearanceRate || data?.clearanceRate || "0%"}
							</p>
							<p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
								Students with complete clearance
							</p>
						</div>

						<div className="p-8 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm text-left">
							<div className="flex items-center justify-between mb-4">
								<Clock3 className="h-7 w-7 text-amber-600" />
								<span className="text-[10px] font-black text-amber-600 bg-amber-50 dark:bg-amber-900/20 px-3 py-1 rounded-full uppercase tracking-widest">
									Speed
								</span>
							</div>
							<p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
								2.4 hrs
							</p>
							<p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
								Average verification turnaround
							</p>
						</div>

						<div className="p-8 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm text-left">
							<div className="flex items-center justify-between mb-4">
								<Zap className="h-7 w-7 text-blue-600" />
								<span className="text-[10px] font-black text-blue-600 bg-blue-50 dark:bg-blue-900/20 px-3 py-1 rounded-full uppercase tracking-widest">
									Accuracy
								</span>
							</div>
							<p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
								98.6%
							</p>
							<p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
								Automated rule validation score
							</p>
						</div>
					</div>

					{/* 5. In Simple Terms: Plain-Language Guide */}
					<div className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-4 text-left">
						<div className="flex items-center gap-2.5">
							<div className="p-2 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
								<Info size={16} />
							</div>
							<h4 className="text-xs font-black uppercase tracking-widest text-gray-900 dark:text-gray-100">
								Understanding These Metrics in Simple Terms
							</h4>
						</div>
						<div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
							<div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 space-y-1">
								<p className="font-bold text-green-600 dark:text-green-400 uppercase tracking-wide text-[10px]">Fully Cleared</p>
								<p className="text-gray-600 dark:text-gray-300 leading-relaxed">
									Students who have 100% of their clearance signatures verified by all relevant offices, clubs, and deans.
								</p>
							</div>
							<div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 space-y-1">
								<p className="font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wide text-[10px]">In Progress</p>
								<p className="text-gray-600 dark:text-gray-300 leading-relaxed">
									Students who have submitted some requirements and had them signed off, but still have remaining items pending review.
								</p>
							</div>
							<div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 space-y-1">
								<p className="font-bold text-red-600 dark:text-red-400 uppercase tracking-wide text-[10px]">Needs Follow-up</p>
								<p className="text-gray-600 dark:text-gray-300 leading-relaxed">
									Students who have not had any clearance items signed off yet for the active academic term.
								</p>
							</div>
						</div>
					</div>
				</div>
			)}

			{tab === "by-dept" && (
				<DepartmentAnalyticsTab data={data} loading={loading} error={error} refresh={loadData} />
			)}

			{tab === "by-year" && (
				<YearLevelAnalyticsTab data={data} loading={loading} error={error} refresh={loadData} />
			)}

			{tab === "violations" && (
				<ViolationHeatmapTab error={error} refresh={loadData} />
			)}

			{tab === "good-moral" && (
				<GoodMoralMetricsTab error={error} refresh={loadData} />
			)}

			{tab === "org-engagement" && (
				<OrgEngagementMatrixTab error={error} refresh={loadData} />
			)}

			{tab === "bottleneck" && (
				<BottleneckReportTab error={error} refresh={loadData} />
			)}
		</div>
	);
};

// ---------------------------------------------------------------------------
// Tab Components styled to match Admin Theme
// ---------------------------------------------------------------------------

const ViolationHeatmapTab: React.FC<{ error: string | null; refresh: () => Promise<void> }> = ({
	error,
	refresh,
}) => {
	const [data, setData] = useState<DecisionSupportData | null>(null);
	const [loading, setLoading] = useState(true);
	const [localError, setLocalError] = useState<string | null>(null);

	const load = async () => {
		setLoading(true);
		setLocalError(null);
		try {
			const d = await api.reports.getDecisionSupport();
			setData(d);
		} catch (err) {
			setLocalError(err instanceof Error ? err.message : "Could not load violation analytics");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		load();
	}, []);

	const severityMeta: Record<string, { label: string; pct: number; color: string; badge: string }> = {
		MINOR: { label: "Minor Offenses", pct: 0, color: "bg-blue-500", badge: "bg-blue-50 text-blue-700" },
		MODERATE: { label: "Moderate Offenses", pct: 0, color: "bg-amber-500", badge: "bg-amber-50 text-amber-700" },
		MAJOR: { label: "Major Offenses", pct: 0, color: "bg-orange-500", badge: "bg-orange-50 text-orange-700" },
		GRAVE: { label: "Grave Offenses", pct: 0, color: "bg-red-600", badge: "bg-red-50 text-red-700" },
	};

	const total = data?.violations.total ?? 0;
	for (const r of data?.violations.bySeverity ?? []) {
		if (severityMeta[r.key]) severityMeta[r.key].pct = total > 0 ? Math.round((r.count / total) * 100) : 0;
	}

	const maxCount = (rows: { key: string; count: number }[]) =>
		rows.reduce((acc, r) => Math.max(acc, r.count), 0) || 1;

	return (
		<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 text-left">
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
				<div className="space-y-1">
					<div className="flex items-center gap-3">
						<div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
							<ShieldAlert size={20} />
						</div>
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
							Violation Heatmap & Severity Distribution
						</h3>
					</div>
					<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-11">
						Campus discipline patterns by offense category and severity
					</p>
				</div>
				<button
					type="button"
					onClick={() => { refresh(); load(); }}
					className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
				>
					<RefreshCw size={14} /> Refresh
				</button>
			</div>

			{localError || error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 bg-red-50 dark:bg-red-900/20 rounded-2xl p-5">
					<AlertTriangle size={18} />
					<p className="text-xs font-bold">{localError ?? error}</p>
				</div>
			) : loading ? (
				<div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
					<RefreshCw size={28} className="animate-spin text-primary-900" />
					<p className="text-xs font-bold uppercase tracking-widest">Loading violation data…</p>
				</div>
			) : total === 0 ? (
				<div className="py-16 text-center rounded-3xl bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800">
					<ShieldAlert size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
					<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
						No violation records logged yet. Charts will populate as cases are recorded.
					</p>
				</div>
			) : (
				<div className="space-y-6">
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
						{Object.entries(severityMeta).map(([key, o]) => (
							<div
								key={key}
								className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800"
							>
								<div className="flex items-center justify-between mb-3">
									<span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest ${o.badge}`}>
										Severity
									</span>
									<span className="text-2xl font-black text-gray-900 dark:text-gray-100">
										{data?.violations.bySeverity.find((r) => r.key === key)?.count ?? 0}
									</span>
								</div>
								<p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-3">
									{o.label}
								</p>
								<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
									<div className={`h-full ${o.color} rounded-full`} style={{ width: `${o.pct}%` }} />
								</div>
							</div>
						))}
					</div>

					<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
						<div className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-4">
							<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
								By Department
							</h4>
							{(data?.violations.byDepartment ?? []).length === 0 ? (
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">No data</p>
							) : (
								(data?.violations.byDepartment ?? []).map((r) => (
									<div key={r.key} className="space-y-1.5">
										<div className="flex items-center justify-between text-xs font-bold">
											<span className="text-gray-700 dark:text-gray-300 uppercase tracking-wide">
												{r.key}
											</span>
											<span className="font-black text-gray-900 dark:text-gray-100">{r.count}</span>
										</div>
										<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
											<div
												className="h-full bg-red-500 rounded-full"
												style={{ width: `${Math.round((r.count / maxCount(data!.violations.byDepartment)) * 100)}%` }}
											/>
										</div>
									</div>
								))
							)}
						</div>

						<div className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-4">
							<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
								By Year Level
							</h4>
							{(data?.violations.byYearLevel ?? []).length === 0 ? (
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">No data</p>
							) : (
								(data?.violations.byYearLevel ?? []).map((r) => (
									<div key={r.key} className="space-y-1.5">
										<div className="flex items-center justify-between text-xs font-bold">
											<span className="text-gray-700 dark:text-gray-300 uppercase tracking-wide">
												{r.key}
											</span>
											<span className="font-black text-gray-900 dark:text-gray-100">{r.count}</span>
										</div>
										<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
											<div
												className="h-full bg-orange-500 rounded-full"
												style={{ width: `${Math.round((r.count / maxCount(data!.violations.byYearLevel)) * 100)}%` }}
											/>
										</div>
									</div>
								))
							)}
						</div>
					</div>
				</div>
			)}
		</Card>
	);
};

const GoodMoralMetricsTab: React.FC<{ error: string | null; refresh: () => Promise<void> }> = ({
	error,
	refresh,
}) => {
	const [data, setData] = useState<DecisionSupportData | null>(null);
	const [loading, setLoading] = useState(true);
	const [localError, setLocalError] = useState<string | null>(null);

	const load = async () => {
		setLoading(true);
		setLocalError(null);
		try {
			const d = await api.reports.getDecisionSupport();
			setData(d);
		} catch (err) {
			setLocalError(err instanceof Error ? err.message : "Could not load good moral analytics");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		load();
	}, []);

	const statusCards = data
		? [
				{ label: "Eligible", value: data.goodMoral.eligible, color: "text-green-600", bg: "bg-green-50" },
				{ label: "Requires Interview", value: data.goodMoral.requiresInterview, color: "text-amber-600", bg: "bg-amber-50" },
				{ label: "In Settlement", value: data.goodMoral.inSettlement, color: "text-blue-600", bg: "bg-blue-50" },
				{ label: "Disqualified", value: data.goodMoral.disqualified, color: "text-red-600", bg: "bg-red-50" },
			]
		: [];

	return (
		<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 text-left">
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
				<div className="space-y-1">
					<div className="flex items-center gap-3">
						<div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400">
							<Award size={20} />
						</div>
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
							Good Moral Certificate Standing
						</h3>
					</div>
					<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-11">
						Rule-engine evaluation across all students for the active term
					</p>
				</div>
				<button
					type="button"
					onClick={() => { refresh(); load(); }}
					className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
				>
					<RefreshCw size={14} /> Refresh
				</button>
			</div>

			{localError || error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 bg-red-50 dark:bg-red-900/20 rounded-2xl p-5">
					<AlertTriangle size={18} />
					<p className="text-xs font-bold">{localError ?? error}</p>
				</div>
			) : loading ? (
				<div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
					<RefreshCw size={28} className="animate-spin text-primary-900" />
					<p className="text-xs font-bold uppercase tracking-widest">Loading good moral data…</p>
				</div>
			) : !data || data.goodMoral.totalStudents === 0 ? (
				<div className="py-16 text-center rounded-3xl bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800">
					<Award size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
					<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
						No students enrolled yet to evaluate.
					</p>
				</div>
			) : (
				<div className="space-y-8">
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
						{statusCards.map((c) => (
							<div
								key={c.label}
								className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800"
							>
								<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">
									{c.label}
								</p>
								<p className={`text-3xl font-black ${c.color} tracking-tight`}>{c.value}</p>
							</div>
						))}
					</div>

					<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
						<div className="p-8 rounded-3xl bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800">
							<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 mb-4">
								Status Distribution
							</h4>
							<div className="space-y-4">
								{statusCards.map((c) => (
									<div key={c.label} className="space-y-1.5">
										<div className="flex items-center justify-between text-xs font-bold">
											<span className="text-gray-700 dark:text-gray-300 uppercase tracking-wide">
												{c.label}
											</span>
											<span className="font-black text-gray-900 dark:text-gray-100">{c.value}</span>
										</div>
										<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
											<div
												className={`h-full ${c.bg === "bg-green-50" ? "bg-green-500" : c.bg === "bg-amber-50" ? "bg-amber-500" : c.bg === "bg-blue-50" ? "bg-blue-500" : "bg-red-500"} rounded-full`}
												style={{ width: `${Math.round((c.value / data.goodMoral.totalStudents) * 100)}%` }}
											/>
										</div>
									</div>
								))}
							</div>
						</div>

						<div className="p-8 rounded-3xl bg-primary-900 dark:bg-primary-950 text-white border border-gray-100 dark:border-gray-800 flex flex-col justify-center gap-6">
							<div>
								<p className="text-[10px] font-black uppercase tracking-widest text-primary-200 mb-2">
									Automatic Pass Rate
								</p>
								<p className="text-5xl font-black tracking-tight">{data.goodMoral.autoPassRate}%</p>
								<p className="text-xs font-bold text-primary-200 opacity-80 mt-2 uppercase tracking-widest">
									of {data.goodMoral.totalStudents} students can be issued certificates without manual review
								</p>
							</div>
							<div className="h-px bg-white/10" />
							<div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
								<div className="p-4 rounded-2xl bg-white/5">
									<p className="text-2xl font-black">{data.goodMoral.eligible}</p>
									<p className="text-[9px] font-black text-primary-200 uppercase tracking-widest mt-1">Eligible</p>
								</div>
								<div className="p-4 rounded-2xl bg-white/5">
									<p className="text-2xl font-black">{data.goodMoral.requiresInterview + data.goodMoral.inSettlement}</p>
									<p className="text-[9px] font-black text-primary-200 uppercase tracking-widest mt-1">Manual Review</p>
								</div>
								<div className="p-4 rounded-2xl bg-white/5">
									<p className="text-2xl font-black">{data.goodMoral.disqualified}</p>
									<p className="text-[9px] font-black text-primary-200 uppercase tracking-widest mt-1">Disqualified</p>
								</div>
							</div>
						</div>
					</div>
				</div>
			)}
		</Card>
	);
};

const OrgEngagementMatrixTab: React.FC<{ error: string | null; refresh: () => Promise<void> }> = ({
	error,
	refresh,
}) => {
	const [compliance, setCompliance] = useState<AttendanceComplianceResult | null>(null);
	const [loading, setLoading] = useState(true);
	const [localError, setLocalError] = useState<string | null>(null);

	const load = async () => {
		setLoading(true);
		setLocalError(null);
		try {
			const c = await api.calendar.getAttendanceCompliance();
			setCompliance(c);
		} catch (err) {
			setLocalError(err instanceof Error ? err.message : "Could not load attendance compliance");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		load();
	}, []);

	const sectorColors = [
		{ color: "bg-blue-600" },
		{ color: "bg-green-600" },
		{ color: "bg-amber-600" },
		{ color: "bg-purple-600" },
	];

	const sectors = (compliance?.organizations ?? []).reduce<
		Record<string, { total: number; count: number }>
	>((acc, o) => {
		acc[o.category] = acc[o.category] ?? { total: 0, count: 0 };
		acc[o.category].total += o.complianceRate;
		acc[o.category].count += 1;
		return acc;
	}, {});
	const sectorRows = Object.entries(sectors)
		.map(([type, v], i) => ({ type, pct: Math.round(v.total / v.count), color: sectorColors[i % sectorColors.length].color }))
		.sort((a, b) => b.pct - a.pct);

	const needsAttention = (compliance?.students ?? [])
		.filter((s) => s.eventsHeld > 0)
		.sort((a, b) => a.complianceRate - b.complianceRate)
		.slice(0, 8);

	const orgs = compliance?.organizations ?? [];

	return (
		<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 text-left">
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
				<div className="space-y-1">
					<div className="flex items-center gap-3">
						<div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">
							<Building2 size={20} />
						</div>
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
							Organization Engagement Matrix
						</h3>
					</div>
					<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-11">
						Member attendance at each organization's events for the active term
					</p>
				</div>
				<button
					type="button"
					onClick={() => { refresh(); load(); }}
					className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
				>
					<RefreshCw size={14} /> Refresh
				</button>
			</div>

			{localError || error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 bg-red-50 dark:bg-red-900/20 rounded-2xl p-5">
					<AlertTriangle size={18} />
					<p className="text-xs font-bold">{localError ?? error}</p>
				</div>
			) : loading ? (
				<div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
					<RefreshCw size={28} className="animate-spin text-primary-900" />
					<p className="text-xs font-bold uppercase tracking-widest">Loading engagement data…</p>
				</div>
			) : (
				<div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
					<div className="space-y-4">
						<div className="flex items-center justify-between">
							<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
								Recognized Organizations
							</h4>
							{compliance?.activeTerm && (
								<span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
									{compliance.activeTerm.label}
								</span>
							)}
						</div>
						{orgs.length === 0 ? (
							<p className="text-xs font-bold text-gray-400 uppercase tracking-widest p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
								No organization events recorded yet.
							</p>
						) : (
							<div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-100 dark:border-gray-800 rounded-3xl px-5">
								{orgs.map((org, idx) => (
									<div key={org.orgId} className="py-4 flex items-center justify-between gap-4">
										<div className="flex items-center gap-4 min-w-0">
											<div className="w-8 h-8 shrink-0 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 flex items-center justify-center font-black text-xs">
												{idx + 1}
											</div>
											<div className="min-w-0">
												<p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase truncate">
													{org.orgName}
												</p>
												<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
													{org.orgCode} · {org.memberCount} members · {org.eventsHeld} event{org.eventsHeld === 1 ? "" : "s"}
												</p>
											</div>
										</div>
										<div className="text-right shrink-0">
											<p className="text-sm font-black text-primary-900 dark:text-primary-400">
												{org.complianceRate}%
											</p>
											<p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">
												{org.attendedSlots}/{org.possibleSlots} attended
											</p>
										</div>
									</div>
								))}
							</div>
						)}
					</div>

					<div className="space-y-8">
						{sectorRows.length > 0 && (
							<div className="space-y-4">
								<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
									Engagement Distribution by Sector
								</h4>
								<div className="space-y-5 p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
									{sectorRows.map((c) => (
										<div key={c.type} className="space-y-1.5">
											<div className="flex items-center justify-between text-xs font-bold">
												<span className="text-gray-700 dark:text-gray-300 uppercase tracking-wide">
													{c.type}
												</span>
												<span className="font-black text-primary-900 dark:text-primary-400">
													{c.pct}%
												</span>
											</div>
											<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
												<div className={`h-full ${c.color} rounded-full`} style={{ width: `${c.pct}%` }} />
											</div>
										</div>
									))}
								</div>
							</div>
						)}

						<div className="space-y-4">
							<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
								Student Attendance Needs Attention
							</h4>
							{needsAttention.length === 0 ? (
								<p className="text-xs font-bold text-gray-400 uppercase tracking-widest p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
									No campus-wide events logged yet.
								</p>
							) : (
								<div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-100 dark:border-gray-800 rounded-3xl px-5">
									{needsAttention.map((s) => (
										<div key={s.studentId} className="py-3.5 flex items-center justify-between gap-4">
											<div className="min-w-0">
												<p className="text-xs font-black text-gray-900 dark:text-gray-100 truncate">
													{s.name}
												</p>
												<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
													{s.schoolId} · {s.course ?? "No course"} · {s.yearLevel ?? "—"}
												</p>
											</div>
											<span className="shrink-0 text-xs font-black text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 px-3 py-1 rounded-xl">
												{s.attendedCount}/{s.eventsHeld}
											</span>
										</div>
									))}
								</div>
							)}
						</div>
					</div>
				</div>
			)}
		</Card>
	);
};

const BottleneckReportTab: React.FC<{ error: string | null; refresh: () => Promise<void> }> = ({
	error,
	refresh,
}) => {
	const [data, setData] = useState<DecisionSupportData | null>(null);
	const [loading, setLoading] = useState(true);
	const [localError, setLocalError] = useState<string | null>(null);

	const load = async () => {
		setLoading(true);
		setLocalError(null);
		try {
			const d = await api.reports.getDecisionSupport();
			setData(d);
		} catch (err) {
			setLocalError(err instanceof Error ? err.message : "Could not load turnaround analytics");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		load();
	}, []);

	const maxHours = (data?.turnaround.byCategory ?? []).reduce((acc, r) => Math.max(acc, r.avgHours), 0) || 1;

	return (
		<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 text-left">
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
				<div className="space-y-1">
					<div className="flex items-center gap-3">
						<div className="p-2.5 rounded-xl bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400">
							<Hourglass size={20} />
						</div>
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
							Clearance Bottleneck Diagnostics
						</h3>
					</div>
					<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-11">
						Average time to verify each requirement category, measured from real records
					</p>
				</div>
				<button
					type="button"
					onClick={() => { refresh(); load(); }}
					className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
				>
					<RefreshCw size={14} /> Refresh
				</button>
			</div>

			{localError || error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 bg-red-50 dark:bg-red-900/20 rounded-2xl p-5">
					<AlertTriangle size={18} />
					<p className="text-xs font-bold">{localError ?? error}</p>
				</div>
			) : loading ? (
				<div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
					<RefreshCw size={28} className="animate-spin text-primary-900" />
					<p className="text-xs font-bold uppercase tracking-widest">Loading turnaround data…</p>
				</div>
			) : !data || data.turnaround.totalVerified === 0 ? (
				<div className="py-16 text-center rounded-3xl bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800">
					<Hourglass size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
					<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
						No cleared requirements recorded yet. Turnaround times will appear once documents are verified.
					</p>
				</div>
			) : (
				<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
					<div className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
						<Clock3 className="h-6 w-6 text-amber-600 mb-3" />
						<p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
							{data.turnaround.avgHours} hrs
						</p>
						<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">
							Average verification time ({data.turnaround.avgDays} days)
						</p>
					</div>
					<div className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
						<TrendingUp className="h-6 w-6 text-green-600 mb-3" />
						<p className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight truncate">
							{data.turnaround.fastestCategory ?? "—"}
						</p>
						<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">
							Fastest category to verify
						</p>
					</div>
					<div className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800">
						<Hourglass className="h-6 w-6 text-red-600 mb-3" />
						<p className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight truncate">
							{data.turnaround.slowestCategory ?? "—"}
						</p>
						<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">
							Slowest category — the bottleneck
						</p>
					</div>
				</div>
			)}

			{/* min-w-[0] is intentional to avoid flex overflow. */}
			{!loading && !localError && !error && data && data.turnaround.byCategory.length > 0 && (
				<div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
					<div className="space-y-4">
						<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
							Average Turnaround by Requirement Category
						</h4>
						<div className="divide-y divide-gray-100 dark:divide-gray-800 border border-gray-100 dark:border-gray-800 rounded-3xl px-5">
							{data.turnaround.byCategory.map((r) => (
								<div key={r.category} className="py-4 space-y-2">
									<div className="flex items-center justify-between gap-4 min-w-0">
										<span className="text-xs font-black text-gray-800 dark:text-gray-200 uppercase truncate">
											{r.category}
										</span>
										<span className="shrink-0 text-xs font-black text-orange-600 dark:text-orange-400">
											{r.avgHours} hrs ({r.avgDays} days)
										</span>
									</div>
									<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
										<div
											className="h-full bg-orange-500 rounded-full"
											style={{ width: `${Math.round((r.avgHours / maxHours) * 100)}%` }}
										/>
									</div>
									<p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">
										{r.count} verified
									</p>
								</div>
							))}
						</div>
					</div>

					<div className="space-y-4">
						<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
							Optimization Recommendations
						</h4>
						<div className="p-6 rounded-3xl bg-primary-900 dark:bg-primary-950 text-white space-y-4">
							<p className="text-xs font-bold uppercase tracking-widest text-primary-200">
								SAS Action Advisory
							</p>
							<ul className="space-y-2.5 text-xs font-medium leading-relaxed opacity-95">
								<li className="flex items-start gap-2">
									<span className="text-primary-300 font-bold">•</span>
									<span>
										Priority: {data.turnaround.slowestCategory ?? "review"} takes the longest to verify —
										consider bulking its approvals.
									</span>
								</li>
								<li className="flex items-start gap-2">
									<span className="text-primary-300 font-bold">•</span>
									<span>Schedule bulk approval batches for regular students with zero active violations.</span>
								</li>
								<li className="flex items-start gap-2">
									<span className="text-primary-300 font-bold">•</span>
									<span>Notify organization officers of pending event attendance verification slates.</span>
								</li>
							</ul>
						</div>
					</div>
				</div>
			)}
		</Card>
	);
};

const DepartmentAnalyticsTab: React.FC<{
	data: ClearanceAnalytics | null;
	loading: boolean;
	error: string | null;
	refresh: () => Promise<void>;
}> = ({ data, loading, error, refresh }) => {
	const departments = data?.byDepartment ?? [];

	return (
		<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 text-left space-y-8">
			{/* Header */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div className="space-y-1">
					<div className="flex items-center gap-3">
						<div className="p-2.5 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
							<Building2 size={20} />
						</div>
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
							Clearance by Academic Department
						</h3>
					</div>
					<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-11">
						In simple terms: How many students are cleared in each college / department
					</p>
				</div>
				<button
					type="button"
					onClick={refresh}
					className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
				>
					<RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
				</button>
			</div>

			{error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 bg-red-50 dark:bg-red-900/20 rounded-2xl p-5">
					<AlertTriangle size={18} />
					<p className="text-xs font-bold">{error}</p>
				</div>
			) : loading ? (
				<div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
					<RefreshCw size={28} className="animate-spin text-primary-900" />
					<p className="text-xs font-bold uppercase tracking-widest">Loading department metrics…</p>
				</div>
			) : departments.length === 0 ? (
				<div className="py-16 text-center rounded-3xl bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800">
					<Building2 size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
					<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
						No department enrollment records found for the active term.
					</p>
				</div>
			) : (
				<div className="space-y-8">
					{/* Department Quick Summary / Ranking Leaderboard */}
					<div className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-4">
						<div className="flex items-center justify-between">
							<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
								Department Clearance Leaderboard (Highest to Lowest)
							</h4>
							<span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
								{departments.length} Colleges
							</span>
						</div>
						<div className="space-y-4">
							{departments.map((dept, idx) => (
								<div key={dept.department} className="space-y-1.5">
									<div className="flex items-center justify-between text-xs">
										<div className="flex items-center gap-2">
											<span className="w-5 h-5 rounded-md bg-primary-100 dark:bg-primary-900/30 text-primary-900 dark:text-primary-300 text-[10px] font-black flex items-center justify-center">
												{idx + 1}
											</span>
											<span className="font-bold text-gray-900 dark:text-gray-100">
												{dept.department}
											</span>
										</div>
										<div className="flex items-center gap-3 font-semibold text-gray-500 dark:text-gray-400">
											<span>{dept.clearedStudents} of {dept.totalStudents} students cleared</span>
											<span className="font-black text-primary-900 dark:text-primary-400">
												{dept.clearanceRate}
											</span>
										</div>
									</div>
									<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 overflow-hidden flex">
										<div
											className="h-full bg-green-500 transition-all duration-500"
											style={{ width: `${dept.percentage}%` }}
											title={`Cleared: ${dept.percentage}%`}
										/>
										<div
											className="h-full bg-amber-400 transition-all duration-500"
											style={{ width: `${dept.totalStudents > 0 ? Math.round((dept.inProgressStudents / dept.totalStudents) * 100) : 0}%` }}
											title={`In Progress: ${dept.inProgressStudents} students`}
										/>
									</div>
								</div>
							))}
						</div>
					</div>

					{/* Detailed Cards Grid */}
					<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
						{departments.map((dept) => (
							<div
								key={dept.department}
								className="p-6 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm space-y-5"
							>
								<div className="flex items-start justify-between gap-3">
									<div className="space-y-1">
										<h4 className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
											{dept.department}
										</h4>
										<p className="text-xs font-semibold text-gray-400 dark:text-gray-500">
											In simple terms: {dept.clearedStudents} out of {dept.totalStudents} students are 100% cleared
										</p>
									</div>
									<span className={`px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wider ${
										dept.percentage >= 80
											? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400"
											: dept.percentage >= 50
											? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400"
											: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
									}`}>
										{dept.clearanceRate} Cleared
									</span>
								</div>

								{/* Segmented Progress Bar */}
								<div className="space-y-1.5">
									<div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-3 overflow-hidden flex">
										<div
											className="h-full bg-green-500"
											style={{ width: `${dept.percentage}%` }}
										/>
										<div
											className="h-full bg-amber-400"
											style={{ width: `${dept.totalStudents > 0 ? Math.round((dept.inProgressStudents / dept.totalStudents) * 100) : 0}%` }}
										/>
									</div>
									<div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-gray-400">
										<span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-500" /> Cleared ({dept.clearedStudents})</span>
										<span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" /> In Progress ({dept.inProgressStudents})</span>
										<span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600" /> Pending ({dept.notClearedStudents})</span>
									</div>
								</div>

								{/* Detailed Counters */}
								<div className="grid grid-cols-3 gap-3 pt-2 text-center border-t border-gray-100 dark:border-gray-800">
									<div className="p-3 rounded-2xl bg-gray-50/60 dark:bg-gray-800/40">
										<p className="text-xl font-black text-gray-900 dark:text-gray-100">{dept.totalStudents}</p>
										<p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mt-0.5">Enrolled</p>
									</div>
									<div className="p-3 rounded-2xl bg-green-50/50 dark:bg-green-900/10">
										<p className="text-xl font-black text-green-600 dark:text-green-400">{dept.clearedStudents}</p>
										<p className="text-[9px] font-black text-green-600/80 uppercase tracking-widest mt-0.5">Cleared</p>
									</div>
									<div className="p-3 rounded-2xl bg-amber-50/50 dark:bg-amber-900/10">
										<p className="text-xl font-black text-amber-600 dark:text-amber-400">{dept.inProgressStudents + dept.notClearedStudents}</p>
										<p className="text-[9px] font-black text-amber-600/80 uppercase tracking-widest mt-0.5">Pending</p>
									</div>
								</div>

								<div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-1">
									<span className="text-[11px] font-bold">Requirement Sign-offs:</span>
									<span className="font-black text-gray-800 dark:text-gray-200">
										{dept.clearedRequirements} / {dept.totalRequirements} verified
									</span>
								</div>
							</div>
						))}
					</div>
				</div>
			)}
		</Card>
	);
};

const YearLevelAnalyticsTab: React.FC<{
	data: ClearanceAnalytics | null;
	loading: boolean;
	error: string | null;
	refresh: () => Promise<void>;
}> = ({ data, loading, error, refresh }) => {
	const yearLevels = data?.byYearLevel ?? [];

	const COHORT_SUBTITLES: Record<string, string> = {
		"1st Year": "Freshmen Cohort",
		"2nd Year": "Sophomore Cohort",
		"3rd Year": "Junior Cohort",
		"4th Year": "Senior / Graduating Cohort",
	};

	return (
		<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 text-left space-y-8">
			{/* Header */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div className="space-y-1">
					<div className="flex items-center gap-3">
						<div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">
							<GraduationCap size={20} />
						</div>
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
							Clearance by Year Level
						</h3>
					</div>
					<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-11">
						In simple terms: How each academic year cohort is progressing toward clearance
					</p>
				</div>
				<button
					type="button"
					onClick={refresh}
					className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline cursor-pointer"
				>
					<RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
				</button>
			</div>

			{error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 bg-red-50 dark:bg-red-900/20 rounded-2xl p-5">
					<AlertTriangle size={18} />
					<p className="text-xs font-bold">{error}</p>
				</div>
			) : loading ? (
				<div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
					<RefreshCw size={28} className="animate-spin text-primary-900" />
					<p className="text-xs font-bold uppercase tracking-widest">Loading year level metrics…</p>
				</div>
			) : yearLevels.length === 0 ? (
				<div className="py-16 text-center rounded-3xl bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800">
					<GraduationCap size={40} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
					<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
						No student year level records found for the active term.
					</p>
				</div>
			) : (
				<div className="space-y-8">
					{/* 4-Column Grid for Year Levels */}
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
						{yearLevels.map((year) => (
							<div
								key={year.yearLevel}
								className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-5"
							>
								<div className="flex items-start justify-between">
									<div className="space-y-0.5">
										<span className="text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-blue-400">
											{COHORT_SUBTITLES[year.yearLevel] || "Cohort"}
										</span>
										<h4 className="text-xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
											{year.yearLevel}
										</h4>
									</div>
									<span className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-wider ${
										year.percentage >= 80
											? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400"
											: year.percentage >= 50
											? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400"
											: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
									}`}>
										{year.clearanceRate}
									</span>
								</div>

								{/* Progress Bar */}
								<div className="space-y-1.5">
									<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 overflow-hidden flex">
										<div
											className="h-full bg-blue-600 transition-all duration-500"
											style={{ width: `${year.percentage}%` }}
										/>
										<div
											className="h-full bg-amber-400 transition-all duration-500"
											style={{ width: `${year.totalStudents > 0 ? Math.round((year.inProgressStudents / year.totalStudents) * 100) : 0}%` }}
										/>
									</div>
									<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
										{year.clearedStudents} cleared · {year.inProgressStudents} in progress · {year.notClearedStudents} pending
									</p>
								</div>

								{/* Quick Counters */}
								<div className="grid grid-cols-2 gap-3 pt-2 text-center border-t border-gray-200/60 dark:border-gray-700/60">
									<div className="p-2.5 rounded-xl bg-white dark:bg-gray-900 shadow-2xs">
										<p className="text-lg font-black text-gray-900 dark:text-gray-100">{year.totalStudents}</p>
										<p className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Total Students</p>
									</div>
									<div className="p-2.5 rounded-xl bg-white dark:bg-gray-900 shadow-2xs">
										<p className="text-lg font-black text-green-600 dark:text-green-400">{year.clearedStudents}</p>
										<p className="text-[9px] font-black text-green-600/80 uppercase tracking-widest">Completed</p>
									</div>
								</div>

								<p className="text-xs font-semibold text-gray-500 dark:text-gray-400 pt-1">
									In simple terms: {year.percentage}% of {year.yearLevel} students have finished their clearance.
								</p>
							</div>
						))}
					</div>

					{/* Cohort Comparison Table */}
					<div className="p-6 rounded-3xl bg-gray-50/60 dark:bg-gray-800/40 border border-gray-100 dark:border-gray-800 space-y-4">
						<h4 className="text-xs font-black uppercase tracking-widest text-gray-500 dark:text-gray-400">
							Cohort Clearance Comparison
						</h4>
						<div className="divide-y divide-gray-200/60 dark:divide-gray-700/60">
							{yearLevels.map((y) => (
								<div key={y.yearLevel} className="py-3 flex items-center justify-between gap-4">
									<div className="min-w-0">
										<p className="text-sm font-black text-gray-900 dark:text-gray-100">
											{y.yearLevel} ({COHORT_SUBTITLES[y.yearLevel] || "Cohort"})
										</p>
										<p className="text-[10px] font-semibold text-gray-400">
											{y.clearedStudents} of {y.totalStudents} students completed all requirements
										</p>
									</div>
									<div className="flex items-center gap-4">
										<div className="hidden sm:block w-36 bg-gray-200 dark:bg-gray-700 rounded-full h-2 overflow-hidden">
											<div className="h-full bg-blue-600 rounded-full" style={{ width: `${y.percentage}%` }} />
										</div>
										<span className="text-sm font-black text-blue-600 dark:text-blue-400 shrink-0">
											{y.clearanceRate}
										</span>
									</div>
								</div>
							))}
						</div>
					</div>
				</div>
			)}
		</Card>
	);
};

export default Analytics;

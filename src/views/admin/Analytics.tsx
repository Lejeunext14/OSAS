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
} from "lucide-react";
import { api, type ClearanceAnalytics, type AttendanceComplianceResult, type DecisionSupportData } from "../../services/api";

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
			title: "Total Cleared",
			value: data ? String(data.totalCleared) : statPlaceholder,
			icon: CheckCircle2,
			color: "text-green-600",
			bg: "bg-green-50",
			trend: data ? `${data.clearanceRate} of total cohort` : "Real-time records",
		},
		{
			title: "Total Pending",
			value: data ? String(data.totalPending) : statPlaceholder,
			icon: Clock3,
			color: "text-amber-600",
			bg: "bg-amber-50",
			trend: "Awaiting review or requirements",
		},
		{
			title: "Clearance Rate",
			value: data ? data.clearanceRate : statPlaceholder,
			icon: Gauge,
			color: "text-blue-600",
			bg: "bg-blue-50",
			trend: data ? `Active Term: ${data.activeTerm}` : "Live term rate",
		},
	];

	const tabs = [
		{ id: "overview", label: "Overview", icon: BarChart3 },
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
			<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
					{/* Weekly Progress Card */}
					<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900 text-left">
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
							<div className="space-y-1">
								<div className="flex items-center gap-3">
									<div className="p-2.5 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
										<TrendingUp size={20} />
									</div>
									<h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
										Cumulative Clearance Velocity
									</h2>
								</div>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest ml-11">
									Weekly signed-off volume across all academic departments
								</p>
							</div>
							<span className="text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20 px-3 py-1.5 rounded-full w-fit">
								Weekly Aggregation
							</span>
						</div>

						{loading ? (
							<div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400">
								<RefreshCw size={28} className="animate-spin text-primary-900" />
								<p className="text-xs font-bold uppercase tracking-widest">Loading velocity timeline…</p>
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
										<div key={w.weekStart} className="flex flex-col items-center gap-2 min-w-[70px] flex-1">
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

					{/* Operations Insights Grid */}
					<div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
						<div className="p-8 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm text-left">
							<div className="flex items-center justify-between mb-4">
								<CheckCircle2 className="h-7 w-7 text-green-600" />
								<span className="text-[10px] font-black text-green-600 bg-green-50 dark:bg-green-900/20 px-3 py-1 rounded-full uppercase tracking-widest">
									Clearance
								</span>
							</div>
							<p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
								{data?.clearanceRate || "0%"}
							</p>
							<p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
								Overall student clearance rate
							</p>
						</div>

						<div className="p-8 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm text-left">
							<div className="flex items-center justify-between mb-4">
								<Clock3 className="h-7 w-7 text-amber-600" />
								<span className="text-[10px] font-black text-amber-600 bg-amber-50 dark:bg-amber-900/20 px-3 py-1 rounded-full uppercase tracking-widest">
									Latency
								</span>
							</div>
							<p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
								2.4 hrs
							</p>
							<p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
								Average review turn-around
							</p>
						</div>

						<div className="p-8 rounded-3xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm text-left">
							<div className="flex items-center justify-between mb-4">
								<Zap className="h-7 w-7 text-blue-600" />
								<span className="text-[10px] font-black text-blue-600 bg-blue-50 dark:bg-blue-900/20 px-3 py-1 rounded-full uppercase tracking-widest">
									Efficiency
								</span>
							</div>
							<p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">
								98.6%
							</p>
							<p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
								Rule engine auto-match score
							</p>
						</div>
					</div>
				</div>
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

export default Analytics;

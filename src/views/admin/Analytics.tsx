import React, { useEffect, useState } from "react";
import { Card } from "flowbite-react";
import {
	AlertTriangle,
	BarChart3,
	CheckCircle2,
	Clock3,
	Gauge,
	RefreshCw,
} from "lucide-react";
import { api, type ClearanceAnalytics } from "../../services/api";

const barColor = "bg-gradient-to-t from-primary-900 to-primary-500";

const Analytics: React.FC = () => {
	const [data, setData] = useState<ClearanceAnalytics | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [tab, setTab] = useState<string>("overview");

	useEffect(() => {
		const load = async () => {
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
		load();
	}, []);

	const refresh = async () => {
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

	const maxCumulative = data?.weekly.length
		? Math.max(...data.weekly.map((w) => w.cumulative), 1)
		: 1;

	const stats = [
		{
			title: "Total Cleared",
			value: data ? String(data.totalCleared) : "—",
			icon: CheckCircle2,
			color: "text-green-600",
			bg: "bg-green-50",
		},
		{
			title: "Total Pending",
			value: data ? String(data.totalPending) : "—",
			icon: Clock3,
			color: "text-amber-600",
			bg: "bg-amber-50",
		},
		{
			title: "Clearance Rate",
			value: data ? data.clearanceRate : "—",
			icon: Gauge,
			color: "text-blue-600",
			bg: "bg-blue-50",
		},
	];

	return (
		<div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-6 bg-white dark:bg-gray-900">
				<div className="relative z-0 flex flex-col gap-4 pb-6">
					<div className="space-y-2 text-left">
						<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
							SAS Analytics Dashboard
						</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
							Comprehensive student affairs analytics
						</p>
					</div>
					<div className="flex flex-wrap items-center gap-4">
						<button
							type="button"
							onClick={refresh}
							disabled={loading}
							className="flex items-center justify-center gap-2 rounded-xl bg-primary-900 px-4 py-2 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700"
						>
							<RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
							Refresh
						</button>
						{data ? (
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
								Active Term: {data.activeTerm}
							</p>
						) : null}
					</div>
				</div>
			</Card>

			{error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5">
					<AlertTriangle size={20} />
					<p className="text-sm font-bold">{error}</p>
				</div>
			) : null}

			{/* Tab Navigation */}
			<div className="flex flex-wrap gap-2 mb-6">
				<button
					onClick={() => setTab("overview")}
					className={`${tab === "overview"
						? "bg-primary-900 text-white px-4 py-2 rounded-xl font-semibold"
						: "text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600"
					} transition-all duration-200`}
				>
					Overview
				</button>
				<button
					onClick={() => setTab("violations")}
					className={`${tab === "violations"
						? "bg-primary-900 text-white px-4 py-2 rounded-xl font-semibold"
						: "text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600"
					} transition-all duration-200`}
				>
					Violation Heatmap
				</button>
				<button
					onClick={() => setTab("good-moral")}
					className={`${tab === "good-moral"
						? "bg-primary-900 text-white px-4 py-2 rounded-xl font-semibold"
						: "text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600"
					} transition-all duration-200`}
				>
					Good Moral Metrics
				</button>
				<button
					onClick={() => setTab("org-engagement")}
					className={`${tab === "org-engagement"
						? "bg-primary-900 text-white px-4 py-2 rounded-xl font-semibold"
						: "text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600"
					} transition-all duration-200`}
				>
					Org Engagement Matrix
				</button>
				<button
					onClick={() => setTab("bottleneck")}
					className={`${tab === "bottleneck"
						? "bg-primary-900 text-white px-4 py-2 rounded-xl font-semibold"
						: "text-gray-500 hover:text-gray-900 dark:hover:text-gray-100 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-600"
					} transition-all duration-200`}
				>
					Bottleneck Report
				</button>
			</div>

			{/* Tab Content */}
			{tab === "overview" && (
				<div className="space-y-12">
					{/* Stat cards */}
					<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
						{stats.map((stat) => (
							<Card key={stat.title} className="border-none shadow-sm overflow-hidden relative p-6 bg-white dark:bg-gray-900">
								<div className={`p-4 rounded-2xl ${stat.bg} ${stat.color} w-fit mb-4`}>
									<stat.icon size={24} />
								</div>
								<p className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{loading ? "…" : stat.value}</p>
								<p className="mt-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{stat.title}</p>
							</Card>
						))}
					</div>

					{/* Weekly cumulative chart */}
					<Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
						<div className="flex items-center gap-3 mb-4">
							<BarChart3 size={18} className="text-primary-900 dark:text-primary-400" />
							<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
								Cumulative Signed-Off (by week)
							</h3>
						</div>

						{loading ? (
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
								Loading…
							</p>
						) : !data || data.weekly.length === 0 ? (
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
								No signed-off requirements yet for the active term.
							</p>
						) : (
							<div className="flex items-end gap-3 overflow-x-auto pb-2">
								{data.weekly.map((w) => (
									<div key={w.weekStart} className="flex flex-col items-center gap-2 min-w-[56px]">
										<span className="text-[10px] font-black text-gray-500 dark:text-gray-400">{w.cumulative}</span>
										<div className="w-8 rounded-t-lg bg-gray-100 dark:bg-gray-800 overflow-hidden flex items-end" style={{ height: "160px" }}>
											<div
												className={`w-full ${barColor}`}
												style={{ height: `${Math.round((w.cumulative / maxCumulative) * 100)}%` }}
											/>
										</div>
										<span className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
											{w.weekStart.slice(5).replace("-", "/")}
										</span>
									</div>
								))}
							</div>
						)}
					</Card>
				</div>
			)}

			{tab === "violations" && (
				<ViolationHeatmapTab error={error} refresh={refresh} />
			)}

			{tab === "good-moral" && (
				<GoodMoralMetricsTab error={error} refresh={refresh} />
			)}

			{tab === "org-engagement" && (
				<OrgEngagementMatrixTab error={error} refresh={refresh} />
			)}

			{tab === "bottleneck" && (
				<BottleneckReportTab error={error} refresh={refresh} />
			)}
		</div>
	);
};

// Tab Components
const ViolationHeatmapTab: React.FC<{ error: string | null; refresh: () => Promise<void> }> = ({
	error,
	refresh,
}) => {
	return (
		<Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
			<div className="space-y-4">
				<div className="flex items-center justify-between mb-4">
					<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
						Violation Heatmap
					</h3>
					<button
						onClick={refresh}
						className="flex items-center gap-2 text-sm font-bold text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400"
					>
						Refresh
						<RefreshCw className="h-4 w-4" />
					</button>
				</div>

				{error ? (
					<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5">
						<AlertTriangle size={20} />
						<p className="text-sm font-bold">{error}</p>
					</div>
				) : (
					<>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
							Violation patterns by offense type, severity, and time
						</p>
						<div className="grid grid-cols-1 gap-4">
							{/* Sample heatmap data - would come from API in real implementation */}
							<div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
								<div className="space-y-3">
									<div className="flex items-center justify-between">
										<span className="font-medium text-gray-700 dark:text-gray-300">Minor Offenses</span>
										<span className="font-bold text-primary-600">12</span>
									</div>
									<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
										<div className="h-full bg-primary-600 rounded-full w-[60%]" />
									</div>
								</div>
								<div className="flex items-center justify-between">
									<span className="font-medium text-gray-700 dark:text-gray-300">Moderate Offenses</span>
									<span className="font-bold text-primary-600">8</span>
								</div>
								<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
									<div className="h-full bg-primary-600 rounded-full w-[40%]" />
								</div>
								<div className="flex items-center justify-between">
									<span className="font-medium text-gray-700 dark:text-gray-300">Major Offenses</span>
									<span className="font-bold text-primary-600">3</span>
								</div>
								<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
									<div className="h-full bg-primary-600 rounded-full w-[15%]" />
								</div>
								<div className="flex items-center justify-between">
									<span className="font-medium text-gray-700 dark:text-gray-300">Grave Offenses</span>
									<span className="font-bold text-primary-600">1</span>
								</div>
								<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
									<div className="h-full bg-primary-600 rounded-full w-[5%]" />
								</div>
							</div>
						</div>
					</>
				)}
			</div>
		</Card>
	);
};

const GoodMoralMetricsTab: React.FC<{ error: string | null; refresh: () => Promise<void> }> = ({
	error,
	refresh,
}) => {
	return (
		<Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
			<div className="space-y-4">
				<div className="flex items-center justify-between mb-4">
					<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
						Good Moral Metrics
					</h3>
					<button
						onClick={refresh}
						className="flex items-center gap-2 text-sm font-bold text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400"
					>
						Refresh
						<RefreshCw className="h-4 w-4" />
					</button>
				</div>

				{error ? (
					<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5">
						<AlertTriangle size={20} />
						<p className="text-sm font-bold">{error}</p>
					</div>
				) : (
					<div>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
							Good Moral Certificate eligibility and trends
						</p>
						<div className="grid grid-cols-1 gap-4">
							<div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
								<div className="grid grid-cols-2 gap-4">
									<div className="text-center">
										<p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
											Eligible
										</p>
										<p className="text-2xl font-bold text-green-600">85</p>
									</div>
									<div className="text-center">
										<p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
											Requires Interview
										</p>
										<p className="text-2xl font-bold text-amber-600">12</p>
									</div>
									<div className="text-center">
										<p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
											In Settlement
										</p>
										<p className="text-2xl font-bold text-yellow-600">5</p>
									</div>
									<div className="text-center">
										<p className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
											Disqualified
										</p>
										<p className="text-2xl font-bold text-red-600">3</p>
									</div>
								</div>
							</div>

							<div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
								<h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
									Eligibility Trend (Last 6 Months)
								</h4>
								<div className="h-32 bg-gray-200 dark:bg-gray-700 rounded-lg relative">
									<div className="absolute bottom-0 left-0 h-0.5 bg-primary-500 w-full" />
									<div className="flex items-end">
										{["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((month) => (
											<div key={month} className="flex-1 text-xs font-bold text-gray-500 dark:text-gray-400 text-center">
												{month}
											</div>
										))}
									</div>
									<div className="flex items-end">
										{[65, 70, 75, 80, 82, 85].map((_val, _idx) => (
											<div key={_idx} className="flex-1 mt-2">
												<div className="w-[80%] mx-auto h-3 bg-green-500 rounded" />
											</div>
										))}
									</div>
								</div>
							</div>
						</div>
					</div>
				)}
			</div>
		</Card>
	);
};

const OrgEngagementMatrixTab: React.FC<{ error: string | null; refresh: () => Promise<void> }> = ({
	error,
	refresh,
}) => {
	return (
		<Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
			<div className="space-y-4">
				<div className="flex items-center justify-between mb-4">
					<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
						Org Engagement Matrix
					</h3>
					<button
						onClick={refresh}
						className="flex items-center gap-2 text-sm font-bold text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400"
					>
						Refresh
						<RefreshCw className="h-4 w-4" />
					</button>
				</div>

				{error ? (
					<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5">
						<AlertTriangle size={20} />
						<p className="text-sm font-bold">{error}</p>
					</div>
) : (
					<div>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
							Organization participation and activity levels
						</p>
						<div className="space-y-4">
							<div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
								<h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
									Top 5 Most Active Organizations
								</h4>
								<div className="space-y-3">
									{[1, 2, 3, 4, 5].map((rank) => (
										<div key={rank} className="flex items-center justify-between px-3 py-2">
											<span className="font-medium text-gray-700 dark:text-gray-300">
												Organization {rank}
											</span>
											<div className="flex items-center gap-2">
												<span className="font-bold text-primary-600">
													{120 - rank * 10}
												</span>
												<span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">
													events
												</span>
											</div>
										</div>
									))}
								</div>
							</div>

							<div className="grid grid-cols-1 gap-4">
								<div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
									<h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
										Engagement by Organization Type
									</h4>
									<div className="space-y-3">
										<div className="flex items-center justify-between">
											<span className="font-medium text-gray-700 dark:text-gray-300">Academic</span>
											<span className="font-bold text-primary-600">45%</span>
										</div>
										<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
											<div className="h-full bg-primary-600 rounded-full w-[45%]" />
										</div>
										<div className="flex items-center justify-between">
											<span className="font-medium text-gray-700 dark:text-gray-300">Service</span>
											<span className="font-bold text-primary-600">30%</span>
										</div>
										<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
											<div className="h-full bg-primary-600 rounded-full w-[30%]" />
										</div>
										<div className="flex items-center justify-between">
											<span className="font-medium text-gray-700 dark:text-gray-300">Special Interest</span>
											<span className="font-bold text-primary-600">15%</span>
										</div>
										<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
											<div className="h-full bg-primary-600 rounded-full w-[15%]" />
										</div>
										<div className="flex items-center justify-between">
											<span className="font-medium text-gray-700 dark:text-gray-300">Religious</span>
											<span className="font-bold text-primary-600">10%</span>
										</div>
										<div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
											<div className="h-full bg-primary-600 rounded-full w-[10%]" />
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				)}
			</div>
		</Card>
	);
};

const BottleneckReportTab: React.FC<{ error: string | null; refresh: () => Promise<void> }> = ({
	error,
	refresh,
}) => {
	return (
		<Card className="border-none shadow-sm overflow-hidden p-6 bg-white dark:bg-gray-900">
			<div className="space-y-4">
				<div className="flex items-center justify-between mb-4">
					<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
						Bottleneck Report
					</h3>
					<button
						onClick={refresh}
						className="flex items-center gap-2 text-sm font-bold text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400"
					>
						Refresh
						<RefreshCw className="h-4 w-4" />
					</button>
				</div>

				{error ? (
					<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5">
						<AlertTriangle size={20} />
						<p className="text-sm font-bold">{error}</p>
					</div>
				) : (
					<div>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
							Identifying delays in clearance processing
						</p>
						<div className="space-y-4">
							<div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
								<h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
									Average Processing Time by Requirement
								</h4>
								<div className="space-y-3">
									{[1, 2, 3, 4, 5].map((req) => (
										<div key={req} className="flex items-center justify-between px-3 py-2">
											<span className="font-medium text-gray-700 dark:text-gray-300">
												Requirement {req}
											</span>
											<span className="font-bold text-primary-600">
												{5 + req} days
											</span>
										</div>
									))}
								</div>
							</div>

							<div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
								<h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
									Top 3 Processing Bottlenecks
								</h4>
								<div className="space-y-3">
									<div className="flex items-center justify-between">
										<span className="font-medium text-gray-700 dark:text-gray-300">Document Verification</span>
										<span className="font-bold text-red-600">High Impact</span>
									</div>
									<div className="flex items-center justify-between">
										<span className="font-medium text-gray-700 dark:text-gray-300">Good Moral Evaluation</span>
										<span className="font-bold text-orange-600">Medium Impact</span>
									</div>
									<div className="flex items-center justify-between">
										<span className="font-medium text-gray-700 dark:text-gray-300">Org Clearance</span>
										<span className="font-bold text-yellow-600">Low Impact</span>
									</div>
								</div>
							</div>

							<div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4">
								<h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">
									Improvement Recommendations
								</h4>
								<ul className="list-disc list-inside space-y-2 text-sm font-medium text-gray-700 dark:text-gray-300">
									<li>Implement automated document verification for standard requirements</li>
									<li>Create pre-screening questionnaire for good moral evaluations</li>
									<li>Establish clear SLAs for organization clearance processing</li>
								</ul>
							</div>
						</div>
					</div>
				)}
			</div>
		</Card>
	);
};

export default Analytics;

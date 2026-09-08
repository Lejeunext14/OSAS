import React, { useEffect, useState } from "react";
import { Card } from "flowbite-react";
import { AlertTriangle, BarChart3, CheckCircle2, Clock3, Gauge, RefreshCw } from "lucide-react";
import { api, type ClearanceAnalytics } from "../../services/api";

const barColor = "bg-gradient-to-t from-primary-900 to-primary-500";

const Analytics: React.FC = () => {
	const [data, setData] = useState<ClearanceAnalytics | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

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
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<BarChart3 size={160} />
				</div>
				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
					<div className="space-y-2 text-left">
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Clearance Analytics</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
							Weekly signed-off requirements over the active term
						</p>
					</div>
					<div className="flex flex-col sm:flex-row gap-4">
						<button
							type="button"
							onClick={refresh}
							disabled={loading}
							className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-xl shadow-primary-900/20 disabled:opacity-50 disabled:cursor-not-allowed"
						>
							<RefreshCw className={`h-5 w-5 ${loading ? "animate-spin" : ""}`} />
							Refresh
						</button>
					</div>
				</div>
				{data ? (
					<p className="mt-6 text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Active Term: {data.activeTerm}</p>
				) : null}
			</Card>

			{error ? (
				<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-6 py-5">
					<AlertTriangle size={20} />
					<p className="text-sm font-bold">{error}</p>
				</div>
			) : null}

			{/* Stat cards */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				{stats.map((stat) => (
					<Card key={stat.title} className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
						<div className={`p-4 rounded-2xl ${stat.bg} ${stat.color} w-fit mb-6`}>
							<stat.icon size={24} />
						</div>
						<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{loading ? "…" : stat.value}</p>
						<p className="mt-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{stat.title}</p>
					</Card>
				))}
			</div>

			{/* Weekly cumulative chart */}
			<Card className="border-none shadow-sm overflow-hidden p-8 bg-white dark:bg-gray-900">
				<div className="flex items-center gap-3 mb-8">
					<BarChart3 size={18} className="text-primary-900 dark:text-primary-400" />
					<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Cumulative Signed-Off (by week)</h3>
				</div>

				{loading ? (
					<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading…</p>
				) : !data || data.weekly.length === 0 ? (
					<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">No signed-off requirements yet for the active term.</p>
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
	);
};

export default Analytics;

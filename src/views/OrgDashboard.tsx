import React, { useEffect, useMemo, useState } from "react";
import { Card } from "flowbite-react";
import { BadgeCheck, Clock3, Users, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api, type AcademicTermRecord, type ClearanceChecklistResponse, type StudentListItem } from "../services/api";
import PieChart from "../components/shared/PieChart";
import { readStoredOrgTermScope, storeOrgTermScope } from "../utils/termScope";

const OrgDashboard: React.FC = () => {
	const { user } = useAuth();
	const profile = user?.profile;
	const orgCode = profile?.orgCode || "";

	const [roster, setRoster] = useState<StudentListItem[]>([]);
	const [checklist, setChecklist] = useState<ClearanceChecklistResponse | null>(null);
	const [termsList, setTermsList] = useState<AcademicTermRecord[]>([]);
	const [selectedTermId, setSelectedTermId] = useState<string>("");
	const [ready, setReady] = useState(false);

	useEffect(() => {
		api.terms.getAll()
			.then((terms) => {
				setTermsList(terms);
				// Follow the semester the org last picked elsewhere (students/reports).
				const remembered = readStoredOrgTermScope();
				const rememberedTerm = remembered ? terms.find((t) => t.id === remembered) : undefined;
				const active = terms.find((t) => t.isActive);
				const target = rememberedTerm ?? active;
				if (target) setSelectedTermId(target.id);
			})
			.catch(() => { /* non-critical */ });
	}, []);

	useEffect(() => {
		let cancelled = false;
		const load = async () => {
			try {
				const termParam = selectedTermId ? { termId: selectedTermId } : undefined;
				const [students, checklistRes] = await Promise.all([
					api.students.getAll(termParam),
					orgCode ? api.organizations.getClearanceChecklist(orgCode, termParam) : Promise.resolve(null),
				]);
				if (cancelled) return;
				setRoster(students);
				setChecklist(checklistRes);
			} catch (err) {
				console.warn("Failed to load dashboard stats:", err);
			} finally {
				if (!cancelled) setReady(true);
			}
		};
		load();
		return () => {
			cancelled = true;
		};
	}, [orgCode, selectedTermId]);

	const formatTermLabel = (t: { academicYear: string; term: string }) =>
		`${t.academicYear} ${t.term.replace('_SEMESTER', '').replace('FIRST', '1st Sem').replace('SECOND', '2nd Sem').replace('SUMMER', 'Summer')}`;
	const selectedTerm = termsList.find((t) => t.id === selectedTermId) ?? null;
	const termLabel = selectedTerm
		? `${formatTermLabel(selectedTerm)}${selectedTerm.isActive ? ' (Active)' : ''}`
		: 'Current term';

	const clearedCount = checklist?.checklist.filter((c) => c.status === "CLEARED").length ?? 0;
	const pendingCount = checklist ? checklist.checklist.length - clearedCount : 0;

	// Aggregate statistics based on live roster + this org's clearance checklist
	const stats = useMemo(() => {
		const totalCount = roster.length;
		const clearanceRate = checklist && checklist.checklist.length > 0
			? Math.round((clearedCount / checklist.checklist.length) * 100)
			: 0;

		return [
			{
				label: "Total Members",
				value: ready ? totalCount.toString() : "—",
				icon: Users,
				color: "text-primary-900",
				bg: "bg-primary-50",
                trend: `Students in ${termLabel}`
			},
			{
				label: "Cleared Members",
				value: ready ? clearedCount.toString() : "—",
				icon: ShieldCheck,
				color: "text-green-600",
				bg: "bg-green-50",
				trend: "Signed off on your clearance"
			},
			{
				label: "Pending Members",
				value: ready ? pendingCount.toString() : "—",
				icon: Clock3,
				color: "text-amber-600",
				bg: "bg-amber-50",
				trend: "Review required"
			},
			{
				label: "Clearance Rate",
				value: ready ? `${clearanceRate}%` : "—",
				icon: BadgeCheck,
				color: "text-blue-600",
				bg: "bg-blue-50",
				trend: "Target: 100%"
			},
		];
	}, [roster, checklist, clearedCount, pendingCount, ready, termLabel]);

	// Requirements distribution for the pie chart (this org's clearance records)
	const requirementStats = useMemo(() => {
		const needsAttention = roster.length - (checklist?.checklist.length ?? 0);

		return [
			{ label: "Cleared", value: clearedCount, color: "#15803d" }, // green-700
			{ label: "Pending", value: pendingCount, color: "#2563eb" }, // blue-600
			{ label: "No Record", value: Math.max(needsAttention, 0), color: "#d97706" }, // amber-600
		];
	}, [roster, checklist, clearedCount, pendingCount]);

	return (
		<div className="space-y-12 animate-in fade-in duration-500">
			{/* Organization Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
					<BadgeCheck size={160} />
				</div>
				<div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8 text-left">
					<div className="flex items-center gap-8">
						<div className="h-24 w-24 rounded-xl bg-primary-900 flex items-center justify-center text-white text-3xl font-black shadow-xl shadow-primary-900/20">
							{profile?.orgName?.[0] || "O"}
						</div>
						<div className="space-y-2">
							<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
								{profile?.orgName} Workspace
							</h2>
							<div className="flex flex-wrap gap-3">
								<span className="px-3 py-1 rounded-lg bg-green-50 dark:bg-green-900/20 text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400 border border-green-600/10 flex items-center gap-1.5">
									<BadgeCheck size={12} />
                                    Recognized Student Organization
								</span>
								<span className="px-3 py-1 rounded-lg bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
									{termLabel}
								</span>
							</div>
						</div>
					</div>
					{termsList.length > 1 && (
						<div className="flex flex-col gap-2 md:items-end">
							<label htmlFor="org-dashboard-term" className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
								Semester scope
							</label>
							<select
								id="org-dashboard-term"
								value={selectedTermId}
								onChange={(e) => {
									setSelectedTermId(e.target.value);
									storeOrgTermScope(e.target.value);
								}}
								className="h-12 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-200 px-5 focus:ring-2 focus:ring-primary-900/10 cursor-pointer"
							>
								{termsList.map((t) => (
									<option key={t.id} value={t.id}>
										{formatTermLabel(t)}{t.isActive ? ' (Active)' : ''}
									</option>
								))}
							</select>
						</div>
					)}
				</div>
			</Card>

			{/* Stats Grid */}
			<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 text-left">
				{stats.map((stat) => (
					<Card key={stat.label} className="relative overflow-hidden border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900">
						<div className={`absolute top-0 right-0 -mr-4 -mt-4 w-32 h-32 rounded-full ${stat.bg} dark:bg-gray-800 opacity-50 group-hover:scale-110 transition-transform duration-500`} />
						<div className="relative z-10 p-4">
							<div className="flex items-center gap-4 mb-4">
								<div className={`p-3 rounded-lg ${stat.bg} dark:bg-gray-800`}>
									<stat.icon className={`h-6 w-6 ${stat.color} dark:text-primary-400`} />
								</div>
								<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] leading-none">
									{stat.label}
								</p>
							</div>
							<p className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tight">{stat.value}</p>
							<p className="mt-3 text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-tighter">
								{stat.trend}
							</p>
						</div>
					</Card>
				))}
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
				<Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900 flex flex-col items-center justify-center min-h-[400px]">
					<div className="w-full text-left mb-8">
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Requirements Distribution</h3>
						<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Status breakdown of all student obligations</p>
					</div>
					<div className="flex-1 w-full flex items-center justify-center">
						<PieChart 
							size={240}
							data={requirementStats} 
						/>
					</div>
				</Card>

				<Card className="border-none shadow-sm p-10 bg-primary-900 text-white flex flex-col justify-center text-left relative overflow-hidden">
					<div className="absolute top-0 right-0 p-8 opacity-10 rotate-12">
						<ShieldCheck size={200} />
					</div>
					<div className="relative z-10 space-y-6">
						<h3 className="text-3xl font-black uppercase tracking-tighter leading-none">Security & <br/>Compliance</h3>
						<p className="text-sm font-bold text-primary-100 uppercase tracking-widest leading-relaxed max-w-sm">
                            Review each member's listed requirements before recording their clearance status.
						</p>
						<div className="pt-4">
							<div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 backdrop-blur-md border border-white/10">
								<div className="h-2 w-2 rounded-full bg-green-400" />
								<span className="text-[10px] font-black uppercase tracking-widest">Encryption Active</span>
							</div>
						</div>
					</div>
				</Card>
			</div>

			{/* Operation Status */}
			<Card className="border-none shadow-sm p-10 bg-gray-50/30 dark:bg-gray-800/30 text-left">
				<div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
					<div className="space-y-2">
						<h3 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Requirements System</h3>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest leading-relaxed max-w-2xl">
							The automated review system is currently processing member status updates. Data is synchronized with the central academic repository every 24 hours.
						</p>
					</div>
					<div className="flex items-center gap-4 bg-white dark:bg-gray-900 p-6 rounded-xl border border-gray-100 dark:border-gray-800 shadow-sm">
						<div className="h-3 w-3 rounded-full bg-green-500 animate-pulse shadow-[0_0_12px_rgba(34,197,94,0.8)]" />
						<span className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-[0.2em]">System Ready</span>
					</div>
				</div>
			</Card>
		</div>
	);
};

export default OrgDashboard;

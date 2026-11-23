import React, { useCallback, useEffect, useState } from "react";
import { Card } from "flowbite-react";
import { ClipboardList, ShieldAlert, Globe, Building2 } from "lucide-react";
import { api, type RequirementDefinitionItem } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const Requirements: React.FC = () => {
	const { user } = useAuth();
	const orgCode = user?.profile.orgCode || "";

	const [reqs, setReqs] = useState<RequirementDefinitionItem[] | null>(null);
	const [globalReqs, setGlobalReqs] = useState<RequirementDefinitionItem[] | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

	const fetchRequirements = useCallback(async () => {
		if (!orgCode) return;
		try {
			const [custom, globals] = await Promise.all([
				api.organizations.getCustomRequirements(orgCode),
				api.settings.getGlobalRequirements(),
			]);
			setReqs(custom);
			setGlobalReqs(globals);
			setLoadError(null);
		} catch (err) {
			setLoadError(err instanceof Error ? err.message : "Could not load requirements");
		} finally {
			setLoading(false);
		}
	}, [orgCode]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		fetchRequirements();
	}, [fetchRequirements]);

	return (
		<div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			{/* Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<ClipboardList size={160} />
				</div>

				<div className="relative z-10 flex items-center gap-6">
					<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
						<ClipboardList size={32} />
					</div>
					<div className="text-left">
						<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Requirements</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
							Requirements are administered by SAS — this page is read-only
						</p>
					</div>
				</div>

				{loadError && (
					<div className="mt-6 p-4 rounded-2xl bg-red-50 dark:bg-red-900/10 text-left relative z-10">
						<p className="text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-wider">{loadError}</p>
					</div>
				)}

				<div className="mt-12 space-y-4 relative z-10">
					{loading ? (
						<div className="py-20 text-center">
							<p className="text-lg font-black text-gray-400 uppercase tracking-tight">Loading requirements…</p>
						</div>
					) : (reqs ?? []).length === 0 ? (
						<div className="py-20 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-[3rem]">
							<ShieldAlert size={48} className="mx-auto mb-4 text-gray-300" />
							<p className="text-lg font-black text-gray-400 uppercase tracking-tight">No Custom Requirements</p>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
								SAS has not added any organization-specific requirements yet
							</p>
						</div>
					) : (
						(reqs ?? []).map((requirement) => (
							<div
								key={requirement.id}
								className="flex flex-col sm:flex-row sm:items-center justify-between rounded-3xl border border-gray-50 dark:border-gray-800 bg-gray-50/30 dark:bg-gray-800/30 p-8 hover:border-primary-100 dark:hover:border-primary-800 hover:bg-white dark:hover:bg-gray-800 hover:shadow-sm transition-all duration-300 group"
							>
								<div className="flex items-center gap-8">
									<div className="p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-colors duration-300 shadow-sm">
										<div className="h-3 w-3 rounded-full bg-current" />
									</div>
									<div className="text-left">
										<div className="flex items-center gap-3 mb-1">
											<p className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{requirement.name}</p>
											<span className="px-2 py-0.5 rounded-lg bg-primary-50 dark:bg-primary-900/30 text-[9px] font-black uppercase text-primary-900 dark:text-primary-400 tracking-widest border border-primary-100 dark:border-primary-800">
												{requirement.category}
											</span>
										</div>
										{requirement.description ? (
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{requirement.description}</p>
										) : null}
									</div>
								</div>
							</div>
						))
					)}
				</div>
			</Card>

			{/* Read-only: SAS global requirements */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-8 py-6 flex items-center gap-4 text-left">
					<Building2 size={20} className="text-primary-900 dark:text-primary-400" />
					<div>
						<h3 className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">University-Wide Requirements</h3>
						<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Fixed SAS requirements all students must fulfill</p>
					</div>
				</div>
				{loading ? (
					<div className="p-8 text-center">
						<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Loading…</p>
					</div>
				) : (
					<div className="divide-y divide-gray-50 dark:divide-gray-800">
						{(globalReqs ?? []).map((req) => (
							<div key={req.id} className="px-8 py-5 flex items-center gap-4">
								<Globe size={15} className="shrink-0 text-gray-400" />
								<p className="flex-1 text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
									{req.name}
								</p>
								<span className="text-[9px] font-black uppercase tracking-widest text-gray-400 border border-gray-100 dark:border-gray-700 rounded-lg px-2.5 py-1">
									{req.category}
								</span>
							</div>
						))}
					</div>
				)}
			</Card>
		</div>
	);
};

export default Requirements;

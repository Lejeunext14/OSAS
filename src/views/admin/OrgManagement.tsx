import React, { useState, useEffect, useMemo } from "react";
import { Card } from "flowbite-react";
import { Building2, CalendarCheck, Users, Filter, Settings, AlertTriangle } from "lucide-react";
import { api, type OrganizationListItem } from "../../services/api";
import type { User } from "../../types/auth";
import OrgProfileEditor from "../../components/admin/OrgProfileEditor";
import AddOrganizationWizard from "../../components/admin/AddOrganizationWizard";
import { useToast } from "../../context/ToastContext";

const OrgManagement: React.FC = () => {
	const toast = useToast();
	const [liveOrgs, setLiveOrgs] = useState<OrganizationListItem[] | null>(null);
	const [selectedOrg, setSelectedOrg] = useState<User | null>(null);
	const [showAddModal, setShowAddModal] = useState(false);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);

	const fetchOrgs = async () => {
		setLoading(true);
		setLoadError(null);
		try {
			const data = await api.organizations.getAll();
			setLiveOrgs(data);
		} catch (err) {
			setLoadError(err instanceof Error ? err.message : "Could not load organizations");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		fetchOrgs();
	}, []);

	const handleSaveOrg = async (updatedOrg: User) => {
		try {
			await api.organizations.update(updatedOrg.id, {
				orgName: updatedOrg.profile.orgName,
				category: updatedOrg.profile.category,
				status: updatedOrg.profile.status,
			});
			await fetchOrgs();
			toast.success("Organization Updated", updatedOrg.profile.orgName);
		} catch (err) {
			toast.error("Update Failed", err instanceof Error ? err.message : "Could not update organization");
		}
	};

	const orgs = useMemo(() => {
		return (liveOrgs ?? []).map((o) => ({
			id: o.id,
			orgId: o.orgCode,
			role: "Organization" as const,
			profile: {
				orgName: o.orgName,
				category: o.category,
				status: o.status,
				course: o.targetCourse || undefined,
			},
		}));
	}, [liveOrgs]);

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Stats Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Total Registered</p>
							<p className="text-5xl font-black text-primary-900 dark:text-primary-400 tracking-tighter">{orgs.length}</p>
						</div>
						<div className="p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 group-hover:scale-110 transition-transform">
							<Building2 className="h-7 w-7 text-primary-900 dark:text-primary-400" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Active Programs</p>
							<p className="text-5xl font-black text-green-600 dark:text-green-500 tracking-tighter">38</p>
						</div>
						<div className="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 group-hover:scale-110 transition-transform">
							<CalendarCheck className="h-7 w-7 text-green-600 dark:text-green-500" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Awaiting Review</p>
							<p className="text-5xl font-black text-amber-600 dark:text-amber-500 tracking-tighter">7</p>
						</div>
						<div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 group-hover:scale-110 transition-transform">
							<Users className="h-7 w-7 text-amber-600 dark:text-amber-500" />
						</div>
					</div>
				</Card>
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
					<div className="text-left">
						<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Organization Directory</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Verified campus student groups</p>
					</div>
					<div className="flex gap-3">
						<button className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
							<Filter size={14} />
							Filter Type
						</button>
						<button 
							onClick={() => setShowAddModal(true)}
							className="px-6 py-3 rounded-2xl bg-primary-900 dark:bg-primary-800 text-[10px] font-black uppercase tracking-widest text-white hover:bg-black dark:hover:bg-primary-700 transition-colors shadow-lg shadow-primary-900/10 dark:shadow-primary-900/20"
						>
							Add Group
						</button>
					</div>
				</div>
				
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Entity</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Account</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Classification</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Current Status</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{loadError ? (
								<tr>
									<td colSpan={5} className="px-10 py-12">
										<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400">
											<AlertTriangle size={20} />
											<p className="text-sm font-bold">{loadError}</p>
										</div>
									</td>
								</tr>
							) : loading ? (
								<tr>
									<td colSpan={5} className="px-10 py-12 text-center">
										<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Organizations...</p>
									</td>
								</tr>
							) : orgs.length === 0 ? (
								<tr>
									<td colSpan={5} className="px-10 py-24 text-center">
										<div className="flex flex-col items-center gap-4">
											<div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
												<Building2 size={40} />
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No organizations found</p>
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">There are no groups to display</p>
										</div>
									</td>
								</tr>
							) : orgs.map((org) => (
								<tr 
									key={org.id} 
									onClick={() => setSelectedOrg(org)}
									className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors cursor-pointer"
								>
									<td className="whitespace-nowrap px-10 py-6">
										<div className="flex items-center gap-6">
											<div className="h-12 w-12 rounded-2xl bg-primary-900/5 dark:bg-primary-400/10 flex items-center justify-center text-primary-900 dark:text-primary-400 font-black text-sm group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm border border-primary-900/10 dark:border-primary-400/10">
												{org.profile.orgName?.[0]}
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors">
												{org.profile.orgName}
											</p>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
											{org.orgId}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-xs font-bold text-gray-700 dark:text-gray-300 tracking-tight uppercase">
										{org.profile.category}
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="inline-flex rounded-2xl bg-green-50 dark:bg-green-900/20 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-500 ring-1 ring-green-600/20 dark:ring-green-400/20 ring-inset">
											{org.profile.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-right">
										<div
											className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 group-hover:border-primary-900 dark:group-hover:border-primary-400 group-hover:text-primary-900 dark:hover:text-primary-400 transition-all"
										>
											<Settings className="h-4 w-4" />
											Configure
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Card>

			{/* Shared Org Editor */}
			<OrgProfileEditor 
				org={selectedOrg} 
				onClose={() => setSelectedOrg(null)} 
				onSave={handleSaveOrg}
			/>

			{/* Shared Org Wizard */}
			<AddOrganizationWizard 
				show={showAddModal} 
				onClose={() => setShowAddModal(false)} 
				onComplete={fetchOrgs}
			/>
		</div>
	);
};

export default OrgManagement;

import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card, Button } from "flowbite-react";
import {
	Archive,
	ArchiveRestore,
	AlertTriangle,
	Building2,
	CalendarCheck,
	CheckCircle2,
	Filter,
	Settings,
	ShieldAlert,
	Trash2,
	Users,
} from "lucide-react";
import { api, type OrganizationListItem } from "../../services/api";
import type { User } from "../../types/auth";
import OrgProfileEditor from "../../components/admin/OrgProfileEditor";
import AddOrganizationWizard from "../../components/admin/AddOrganizationWizard";
import CustomModal from "../../components/shared/CustomModal";
import TablePagination, { usePagination } from "../../components/shared/TablePagination";
import { useToast } from "../../context/ToastContext";

type RemovalChoice = "ARCHIVE" | "DEACTIVATE";

interface OrgRow extends User {
	showViolations?: boolean;
	memberCount: number;
	isArchived: boolean;
	purgeAfter: string | null;
	purgeDaysRemaining: number | null;
}

const ARCHIVE_RETENTION_DAYS = 30;

const toRow = (o: OrganizationListItem): OrgRow => ({
	id: o.id,
	orgId: o.orgCode,
	role: "Organization" as const,
	profile: {
		orgName: o.orgName,
		category: o.category,
		status: o.status,
		course: o.targetCourse || undefined,
	},
	showViolations: o.showViolations,
	memberCount: o.memberCount,
	isArchived: Boolean(o.isArchived),
	purgeAfter: o.purgeAfter ?? null,
	purgeDaysRemaining: o.purgeDaysRemaining ?? null,
});

const formatDate = (value: string | null): string =>
	value ? new Date(value).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "—";

const OrgManagement: React.FC = () => {
	const toast = useToast();
	const navigate = useNavigate();
	const [liveOrgs, setLiveOrgs] = useState<OrganizationListItem[] | null>(null);
	const [selectedOrg, setSelectedOrg] = useState<OrgRow | null>(null);
	const [editorTab, setEditorTab] = useState<"profile" | "members">("profile");
	const [orgToDelete, setOrgToDelete] = useState<OrgRow | null>(null);
	const [orgToPurge, setOrgToPurge] = useState<OrgRow | null>(null);
	const [deleteStep, setDeleteStep] = useState<1 | 2 | 3>(1);
	const [removalChoice, setRemovalChoice] = useState<RemovalChoice>("ARCHIVE");
	const [confirmationText, setConfirmationText] = useState("");
	const [isDeleting, setIsDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const [showAddModal, setShowAddModal] = useState(false);
	const [showArchived, setShowArchived] = useState(false);
	const [togglingViolations, setTogglingViolations] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);
	// Captured when the directory is fetched so render stays pure.
	const [nowMs, setNowMs] = useState(0);

	const fetchOrgs = async (includeArchived = showArchived) => {
		setLoading(true);
		setLoadError(null);
		try {
			const data = await api.organizations.getAll(includeArchived);
			setLiveOrgs(data);
			setNowMs(Date.now());
		} catch (err) {
			setLoadError(err instanceof Error ? err.message : "Could not load organizations");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		fetchOrgs(showArchived);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [showArchived]);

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
			console.warn("Org update failed:", err);
		}
	};

	const handleToggleViolations = async (org: OrgRow) => {
		setTogglingViolations(org.id);
		try {
			await api.organizations.update(org.id, { showViolations: !org.showViolations });
			toast.success(
				org.showViolations ? "Violations Hidden" : "Violations Visible",
				`${org.profile.orgName} will ${org.showViolations ? "no longer" : "now"} see its own filed violations.`
			);
			await fetchOrgs();
		} catch (err) {
			console.warn("Violation visibility update failed:", err);
			toast.error("Update Failed", err instanceof Error ? err.message : "Could not change violation visibility.");
		} finally {
			setTogglingViolations(null);
		}
	};

	const openRemoveFlow = (org: OrgRow) => {
		setOrgToDelete(org);
		setDeleteStep(1);
		setRemovalChoice("ARCHIVE");
		setConfirmationText("");
		setDeleteError(null);
	};

	const closeRemoveFlow = () => {
		if (isDeleting) return;
		setOrgToDelete(null);
		setDeleteError(null);
		setConfirmationText("");
	};

	const handleDeactivate = async (org: OrgRow) => {
		setIsDeleting(true);
		setDeleteError(null);
		try {
			await api.organizations.update(org.id, { status: "INACTIVE" });
			toast.success("Organization Deactivated", `${org.profile.orgName} is now inactive. Historical records are intact.`);
			setOrgToDelete(null);
			await fetchOrgs();
		} catch (err) {
			setDeleteError(err instanceof Error ? err.message : "Failed to deactivate organization");
		} finally {
			setIsDeleting(false);
		}
	};

	const handleArchive = async (org: OrgRow) => {
		setIsDeleting(true);
		setDeleteError(null);
		try {
			const res = await api.organizations.delete(org.id);
			toast.success(
				"Organization Archived",
				`${org.profile.orgName} is archived until ${formatDate(res.purgeAfter)}. You can restore it before then.`
			);
			setOrgToDelete(null);
			setShowArchived(true);
			await fetchOrgs(true);
		} catch (err) {
			setDeleteError(err instanceof Error ? err.message : "Failed to archive organization");
		} finally {
			setIsDeleting(false);
		}
	};

	const handleRestore = async (org: OrgRow) => {
		try {
			await api.organizations.restore(org.id);
			toast.success("Organization Restored", `${org.profile.orgName} is active again.`);
			await fetchOrgs(true);
		} catch (err) {
			toast.error("Restore Failed", err instanceof Error ? err.message : "Could not restore the organization.");
		}
	};

	const handlePurge = async () => {
		if (!orgToPurge) return;
		setIsDeleting(true);
		setDeleteError(null);
		try {
			await api.organizations.purge(orgToPurge.id);
			toast.success("Organization Deleted", `${orgToPurge.profile.orgName} was permanently deleted.`);
			setOrgToPurge(null);
			await fetchOrgs(true);
		} catch (err) {
			setDeleteError(err instanceof Error ? err.message : "Could not permanently delete the organization.");
		} finally {
			setIsDeleting(false);
		}
	};

	const orgs = useMemo(() => (liveOrgs ?? []).map(toRow), [liveOrgs]);

	const activeCount = useMemo(() => orgs.filter((o) => !o.isArchived && o.profile.status !== "INACTIVE").length, [orgs]);
	const archivedCount = useMemo(() => orgs.filter((o) => o.isArchived).length, [orgs]);

	const { page, setPage, totalPages, totalItems, pageSize, paginatedItems: paginatedOrgs } = usePagination(orgs);

	const openEditor = (org: OrgRow, tab: "profile" | "members" = "profile") => {
		setEditorTab(tab);
		setSelectedOrg(org);
	};

	const projectedPurgeDate = useMemo(() => {
		const d = new Date();
		d.setDate(d.getDate() + ARCHIVE_RETENTION_DAYS);
		return d;
	}, []);

	const confirmationMatches =
		Boolean(orgToDelete) && confirmationText.trim().toUpperCase() === (orgToDelete?.orgId ?? "").toUpperCase();
	const archiveIsPurgeable = (org: OrgRow) => {
		const purgeAfter = org.purgeAfter;
		return Boolean(purgeAfter) && new Date(purgeAfter as string).getTime() <= nowMs;
	};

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
						<div className="p-4 rounded-lg bg-primary-50 dark:bg-primary-900/20 group-hover:scale-110 transition-transform">
							<Building2 className="h-7 w-7 text-primary-900 dark:text-primary-400" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Active Organizations</p>
							<p className="text-5xl font-black text-green-600 dark:text-green-500 tracking-tighter">{activeCount}</p>
						</div>
						<div className="p-4 rounded-lg bg-green-50 dark:bg-green-900/20 group-hover:scale-110 transition-transform">
							<CalendarCheck className="h-7 w-7 text-green-600 dark:text-green-500" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Archived (30-day hold)</p>
							<p className="text-5xl font-black text-amber-600 dark:text-amber-500 tracking-tighter">{archivedCount}</p>
						</div>
						<div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 group-hover:scale-110 transition-transform">
							<Archive className="h-7 w-7 text-amber-600 dark:text-amber-500" />
						</div>
					</div>
				</Card>
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
					<div className="text-left">
						<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Organization Directory</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
							{showArchived ? "Active and archived campus student groups" : "Verified campus student groups"}
						</p>
					</div>
					<div className="flex gap-3">
						<button
							type="button"
							onClick={() => setShowArchived((v) => !v)}
							className={`flex items-center gap-2 px-5 py-3 rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors ${
								showArchived
									? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40"
									: "bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700"
							}`}
							title="Archived organizations stay restorable for 30 days"
						>
							<Filter size={14} />
							{showArchived ? "Showing Archived" : "Show Archived"}
						</button>
						<button
							type="button"
							onClick={() => setShowAddModal(true)}
							className="px-6 py-3 rounded-lg bg-primary-900 dark:bg-primary-800 text-[10px] font-black uppercase tracking-widest text-white hover:bg-black dark:hover:bg-primary-700 transition-colors shadow-lg shadow-primary-900/10 dark:shadow-primary-900/20"
						>
							Add Group
						</button>
					</div>
				</div>

				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Entity</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Account</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Classification</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Members</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Current Status</th>
								<th className="px-4 py-3.5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{loadError ? (
								<tr>
									<td colSpan={6} className="px-10 py-12">
										<div className="flex items-center gap-3 justify-center text-red-600 dark:text-red-400">
											<AlertTriangle size={20} />
											<p className="text-sm font-bold">{loadError}</p>
										</div>
									</td>
								</tr>
							) : loading ? (
								<tr>
									<td colSpan={6} className="px-10 py-12 text-center">
										<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Loading Organizations...</p>
									</td>
								</tr>
							) : orgs.length === 0 ? (
								<tr>
									<td colSpan={6} className="px-10 py-24 text-center">
										<div className="flex flex-col items-center gap-4">
											<div className="p-6 rounded-full bg-gray-50 dark:bg-gray-800 text-gray-300 dark:text-gray-600">
												<Building2 size={40} />
											</div>
											<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">No organizations found</p>
											<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">There are no groups to display</p>
										</div>
									</td>
								</tr>
							) : paginatedOrgs.map((org) => (
								<tr
									key={org.id}
									onClick={() => openEditor(org)}
									className={`group transition-colors ${org.isArchived ? "opacity-70 hover:opacity-90" : "hover:bg-primary-50/30 dark:hover:bg-primary-900/5"} cursor-pointer`}
								>
									<td className="whitespace-nowrap px-4 py-3">
										<div className="flex items-center gap-3">
											<div className="h-9 w-9 shrink-0 rounded-lg bg-primary-900/5 dark:bg-primary-400/10 flex items-center justify-center text-primary-900 dark:text-primary-400 font-black text-sm group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-300 shadow-sm border border-primary-900/10 dark:border-primary-400/10">
												{org.profile.orgName?.[0]}
											</div>
											<div>
												<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors">
													{org.profile.orgName}
												</p>
												{org.isArchived ? (
													<p className="text-[9px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 mt-0.5">
														{archiveIsPurgeable(org)
															? "Retention elapsed — purge available"
															: `Purge in ${org.purgeDaysRemaining ?? 0} day${org.purgeDaysRemaining === 1 ? "" : "s"}`}
													</p>
												) : null}
											</div>
										</div>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
											{org.orgId}
										</span>
									</td>
									<td className="whitespace-nowrap px-4 py-3 text-xs font-bold text-gray-700 dark:text-gray-300 tracking-tight uppercase">
										{org.profile.category}
									</td>
									<td className="whitespace-nowrap px-4 py-3" onClick={(e) => e.stopPropagation()}>
										<button
											type="button"
											disabled={org.isArchived}
											onClick={() => openEditor(org, "members")}
											className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
											title={org.isArchived ? "Restore the organization to manage members" : "Open the member roster"}
										>
											<Users size={12} />
											{org.memberCount}
										</button>
									</td>
									<td className="whitespace-nowrap px-4 py-3">
										<span className={`inline-flex rounded-lg px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${
											org.isArchived
												? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 ring-amber-600/20"
												: org.profile.status === "INACTIVE"
													? "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 ring-gray-300 dark:ring-gray-700"
													: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-500 ring-green-600/20 dark:ring-green-400/20"
										}`}>
											{org.isArchived ? "ARCHIVED" : org.profile.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-4 py-3 text-right">
										<div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
											{org.isArchived ? (
												<>
													<button
														type="button"
														onClick={() => handleRestore(org)}
														className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-green-700 dark:text-green-400 hover:border-green-600 transition-all shadow-sm"
														title="Restore this organization before its retention window ends"
													>
														<ArchiveRestore className="h-3.5 w-3.5" />
														Restore
													</button>
													<button
														type="button"
														onClick={() => {
															setOrgToPurge(org);
															setDeleteError(null);
														}}
														disabled={!archiveIsPurgeable(org)}
														className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 text-[10px] font-black uppercase tracking-widest text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-red-50 disabled:hover:text-red-600"
														title={archiveIsPurgeable(org) ? "Permanently delete this archived organization" : `Available after ${formatDate(org.purgeAfter)}`}
													>
														<Trash2 className="h-3.5 w-3.5" />
														Delete Forever
													</button>
												</>
											) : (
												<>
													<button
														type="button"
														onClick={() => openEditor(org)}
														className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all shadow-sm"
														title="Edit profile or manage members"
													>
														<Settings className="h-3.5 w-3.5" />
														Configure
													</button>
													<button
														type="button"
														onClick={() => handleToggleViolations(org)}
														disabled={togglingViolations === org.id}
														title={org.showViolations ? "Orgs see their own filed violations — click to hide" : "Violations hidden — click to opt this org in"}
														className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-[10px] font-black uppercase tracking-widest transition-all shadow-sm disabled:opacity-50 ${
															org.showViolations
																? "bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-900/30 text-amber-700 dark:text-amber-400"
																: "bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 text-gray-400 dark:text-gray-500"
														}`}
													>
														<ShieldAlert className="h-3.5 w-3.5" />
														{org.showViolations ? "Violations On" : "Violations Off"}
													</button>
													<button
														type="button"
														onClick={() => openRemoveFlow(org)}
														className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-900/30 text-[10px] font-black uppercase tracking-widest text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white dark:hover:bg-red-700 transition-all shadow-sm"
														title="Deactivate or archive this group"
													>
														<Trash2 className="h-3.5 w-3.5" />
														Remove
													</button>
												</>
											)}
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<TablePagination
					page={page}
					totalPages={totalPages}
					totalItems={totalItems}
					pageSize={pageSize}
					onPageChange={setPage}
				/>
			</Card>

			{/* Shared Org Editor (Profile + Members) */}
			<OrgProfileEditor
				org={selectedOrg}
				initialTab={editorTab}
				onClose={() => setSelectedOrg(null)}
				onSave={handleSaveOrg}
				onDelete={(org) => openRemoveFlow(org as OrgRow)}
				onOpenMember={(userId) => navigate(`/admin/students/${userId}`)}
			/>

			{/* Shared Org Wizard */}
			<AddOrganizationWizard
				show={showAddModal}
				onClose={() => setShowAddModal(false)}
				onComplete={fetchOrgs}
			/>

			{/* Three-step Remove Flow */}
			<CustomModal
				show={!!orgToDelete}
				onClose={closeRemoveFlow}
				title="Remove Group"
				subtitle={orgToDelete ? `${orgToDelete.profile.orgName} (${orgToDelete.orgId})` : undefined}
				icon={AlertTriangle}
				iconColor="text-red-600"
			>
				<div className="space-y-6 text-left">
					<div className="flex items-center gap-2">
						{[1, 2, 3].map((step) => (
							<div key={step} className="flex flex-1 items-center gap-2">
								<span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
									deleteStep === step
										? "bg-primary-900 text-white"
										: deleteStep > step
											? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
											: "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500"
								}`}>
									{deleteStep > step ? <CheckCircle2 size={14} /> : step}
								</span>
								<span className={`text-[9px] font-black uppercase tracking-widest ${deleteStep === step ? "text-gray-900 dark:text-gray-100" : "text-gray-400"}`}>
									{step === 1 ? "Method" : step === 2 ? "Confirm" : "Final Review"}
								</span>
								{step < 3 ? <span className="h-px flex-1 bg-gray-100 dark:bg-gray-800" /> : null}
							</div>
						))}
					</div>

					{deleteError ? (
						<div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-bold flex items-center gap-3">
							<AlertTriangle size={18} />
							<span>{deleteError}</span>
						</div>
					) : null}

					{deleteStep === 1 ? (
						<div className="space-y-4">
							<p className="text-sm font-medium text-gray-600 dark:text-gray-300">
								Choose how to remove <span className="font-bold text-gray-900 dark:text-gray-100">{orgToDelete?.profile.orgName}</span>. Nothing is destroyed immediately.
							</p>
							<button
								type="button"
								onClick={() => setRemovalChoice("ARCHIVE")}
								className={`w-full text-left p-5 rounded-lg border transition-all ${
									removalChoice === "ARCHIVE"
										? "border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-900/10 ring-1 ring-red-200 dark:ring-red-900/40"
										: "border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30 hover:border-gray-200 dark:hover:border-gray-700"
								}`}
							>
								<div className="flex items-center justify-between gap-3">
									<h4 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Archive &amp; delete later</h4>
									<Archive size={16} className="text-red-600 dark:text-red-400" />
								</div>
								<p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
									Disables the group and its login, hides it from every directory, and keeps it restorable for {ARCHIVE_RETENTION_DAYS} days. Permanent deletion only becomes available after that window.
								</p>
							</button>
							<button
								type="button"
								onClick={() => setRemovalChoice("DEACTIVATE")}
								className={`w-full text-left p-5 rounded-lg border transition-all ${
									removalChoice === "DEACTIVATE"
										? "border-primary-900/30 dark:border-primary-400/30 bg-primary-50/60 dark:bg-primary-900/10 ring-1 ring-primary-900/10"
										: "border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30 hover:border-gray-200 dark:hover:border-gray-700"
								}`}
							>
								<div className="flex items-center justify-between gap-3">
									<h4 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Deactivate only</h4>
									<ShieldAlert size={16} className="text-primary-900 dark:text-primary-400" />
								</div>
								<p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
									Marks the group INACTIVE and blocks its login. All members, clearances, violations, and documents stay visible for audits. Reversible from the profile.
								</p>
							</button>
						</div>
					) : null}

					{deleteStep === 2 ? (
						<div className="space-y-4">
							<p className="text-sm font-medium text-gray-600 dark:text-gray-300">
								Type the organization code <span className="font-mono font-black text-gray-900 dark:text-gray-100">{orgToDelete?.orgId}</span> to confirm the {removalChoice === "ARCHIVE" ? "archive" : "deactivation"}.
							</p>
							<input
								type="text"
								value={confirmationText}
								onChange={(e) => setConfirmationText(e.target.value)}
								placeholder={orgToDelete?.orgId}
								className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-3 text-sm font-mono font-bold text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:ring-2 focus:ring-primary-900/10"
								autoFocus
							/>
							{removalChoice === "ARCHIVE" ? (
								<div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-900/40 text-xs font-bold text-amber-800 dark:text-amber-300">
									Archiving disables the org login and removes it from all directories. It remains restorable until{" "}
									<span className="font-black">{formatDate(projectedPurgeDate.toISOString())}</span>, after which an admin may delete it permanently.
								</div>
							) : null}
						</div>
					) : null}

					{deleteStep === 3 ? (
						<div className="space-y-4">
							<div className="p-5 rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/30 space-y-3">
								<div className="flex items-center justify-between gap-3 text-xs">
									<span className="font-bold uppercase tracking-widest text-gray-400">Organization</span>
									<span className="font-black text-gray-900 dark:text-gray-100">{orgToDelete?.profile.orgName}</span>
								</div>
								<div className="flex items-center justify-between gap-3 text-xs">
									<span className="font-bold uppercase tracking-widest text-gray-400">Code</span>
									<span className="font-mono font-black text-gray-900 dark:text-gray-100">{orgToDelete?.orgId}</span>
								</div>
								<div className="flex items-center justify-between gap-3 text-xs">
									<span className="font-bold uppercase tracking-widest text-gray-400">Action</span>
									<span className={`font-black uppercase ${removalChoice === "ARCHIVE" ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}>
										{removalChoice === "ARCHIVE" ? "Archive (30-day retention)" : "Deactivate"}
									</span>
								</div>
								{removalChoice === "ARCHIVE" ? (
									<>
										<div className="flex items-center justify-between gap-3 text-xs">
											<span className="font-bold uppercase tracking-widest text-gray-400">Deletion possible after</span>
											<span className="font-black text-gray-900 dark:text-gray-100">{formatDate(projectedPurgeDate.toISOString())}</span>
										</div>
										<div className="flex items-center justify-between gap-3 text-xs">
											<span className="font-bold uppercase tracking-widest text-gray-400">Members affected</span>
											<span className="font-black text-gray-900 dark:text-gray-100">{orgToDelete?.memberCount ?? 0}</span>
										</div>
									</>
								) : null}
							</div>
							<p className="text-xs font-bold text-gray-500 dark:text-gray-400">
								This is the final confirmation. {removalChoice === "ARCHIVE"
									? `The organization will be archived immediately and permanently deletable after ${formatDate(projectedPurgeDate.toISOString())}.`
									: "The organization will be set to INACTIVE; records are preserved."}
							</p>
						</div>
					) : null}

					<div className="pt-4 flex flex-col sm:flex-row justify-between gap-3 border-t border-gray-100 dark:border-gray-800">
						<Button
							color="gray"
							onClick={() => {
								if (deleteStep === 1) closeRemoveFlow();
								else setDeleteStep((s) => (s === 3 ? 2 : 1));
							}}
							disabled={isDeleting}
							className="rounded-lg uppercase text-[10px] font-black tracking-widest"
						>
							{deleteStep === 1 ? "Cancel" : "Back"}
						</Button>
						{deleteStep < 3 ? (
							<Button
								color={deleteStep === 2 && !confirmationMatches ? "gray" : "failure"}
								onClick={() => setDeleteStep((s) => (s === 1 ? 2 : 3))}
								disabled={deleteStep === 2 && !confirmationMatches}
								className={`rounded-lg uppercase text-[10px] font-black tracking-widest ${deleteStep === 2 && !confirmationMatches ? "cursor-not-allowed" : "bg-red-600 hover:bg-red-700"}`}
							>
								Continue
							</Button>
						) : (
							<Button
								color="failure"
								onClick={() => {
									if (!orgToDelete) return;
									if (removalChoice === "ARCHIVE") handleArchive(orgToDelete);
									else handleDeactivate(orgToDelete);
								}}
								disabled={isDeleting || !confirmationMatches}
								className="rounded-lg uppercase text-[10px] font-black tracking-widest bg-red-600 hover:bg-red-700"
							>
								{isDeleting
									? "Processing..."
									: removalChoice === "ARCHIVE"
										? "Archive Organization"
										: "Deactivate Organization"}
							</Button>
						)}
					</div>
				</div>
			</CustomModal>

			{/* Permanent purge confirmation (only after retention) */}
			<CustomModal
				show={!!orgToPurge}
				onClose={() => {
					if (!isDeleting) setOrgToPurge(null);
				}}
				title="Delete Permanently"
				subtitle={orgToPurge ? `${orgToPurge.profile.orgName} (${orgToPurge.orgId})` : undefined}
				icon={Trash2}
				iconColor="text-red-600"
			>
				<div className="space-y-6 text-left">
					<p className="text-sm font-medium text-gray-600 dark:text-gray-300">
						The retention window for <span className="font-bold text-gray-900 dark:text-gray-100">{orgToPurge?.profile.orgName}</span> has ended. Permanently deleting it removes the organization, its login, memberships, custom requirements, and archived documents. This cannot be undone.
					</p>
					{deleteError ? (
						<div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-bold flex items-center gap-3">
							<AlertTriangle size={18} />
							<span>{deleteError}</span>
						</div>
					) : null}
					<div className="flex justify-end gap-3">
						<Button color="gray" onClick={() => setOrgToPurge(null)} disabled={isDeleting} className="rounded-lg uppercase text-[10px] font-black tracking-widest">
							Cancel
						</Button>
						<Button color="failure" onClick={handlePurge} disabled={isDeleting} className="rounded-lg uppercase text-[10px] font-black tracking-widest bg-red-600 hover:bg-red-700">
							<Trash2 size={14} className="mr-2" />
							{isDeleting ? "Deleting..." : "Delete Forever"}
						</Button>
					</div>
				</div>
			</CustomModal>
		</div>
	);
};

export default OrgManagement;
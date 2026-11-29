import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Select } from "flowbite-react";
import { AlertTriangle, ExternalLink, Loader2, Search, Trash2, UserPlus, Users } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import TablePagination from "../shared/TablePagination";
import AddOrgMemberModal from "./AddOrgMemberModal";
import { api, type OrgMemberListItem, type OrgMemberRole, type OrgMemberStatus } from "../../services/api";
import { useToast } from "../../context/ToastContext";

const ROLE_OPTIONS: OrgMemberRole[] = ["MEMBER", "OFFICER", "PRESIDENT"];
const PAGE_SIZE = 10;

const ROLE_BADGE: Record<string, string> = {
	PRESIDENT: "bg-primary-900/10 text-primary-900 dark:text-primary-400 ring-primary-900/20",
	OFFICER: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400 ring-amber-600/20",
	MEMBER: "bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-400 ring-gray-300 dark:ring-gray-700",
};

interface OrgMembersPanelProps {
	/** Organization id or org code; both are accepted by the API. */
	orgId: string;
	orgCode: string;
	onOpenMember: (userId: string) => void;
	canManage?: boolean;
}

const OrgMembersPanel: React.FC<OrgMembersPanelProps> = ({ orgId, orgCode, onOpenMember, canManage = true }) => {
	const toast = useToast();
	const [members, setMembers] = useState<OrgMemberListItem[]>([]);
	const [counts, setCounts] = useState({ total: 0, active: 0, inactive: 0 });
	const [total, setTotal] = useState(0);
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [debouncedSearch, setDebouncedSearch] = useState("");
	const [roleFilter, setRoleFilter] = useState<OrgMemberRole | "">("");
	const [statusFilter, setStatusFilter] = useState<OrgMemberStatus | "">("");
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [showAdd, setShowAdd] = useState(false);
	const [removeTarget, setRemoveTarget] = useState<OrgMemberListItem | null>(null);
	const [busyUserId, setBusyUserId] = useState<string | null>(null);
	const [removing, setRemoving] = useState(false);
	const [refreshKey, setRefreshKey] = useState(0);

	useEffect(() => {
		const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
		return () => clearTimeout(timer);
	}, [search]);

	useEffect(() => {
		// Reset to the first page whenever the filters change.
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setPage(1);
	}, [debouncedSearch, roleFilter, statusFilter]);

	const loadMembers = useCallback(async () => {
		if (!orgId) return;
		setLoading(true);
		setError(null);
		try {
			const res = await api.organizations.getMembers(orgId, {
				search: debouncedSearch || undefined,
				role: roleFilter || undefined,
				status: statusFilter || undefined,
				page,
				pageSize: PAGE_SIZE,
			});
			setMembers(res.items);
			setCounts(res.counts);
			setTotal(res.total);
		} catch (err) {
			console.warn("Failed to load organization members:", err);
			setError("Could not load members. Check your connection and try again.");
		} finally {
			setLoading(false);
		}
	}, [orgId, debouncedSearch, roleFilter, statusFilter, page]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		loadMembers();
	}, [loadMembers, refreshKey]);

	const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

	const refresh = () => setRefreshKey((k) => k + 1);

	const handleRoleChange = async (member: OrgMemberListItem, role: OrgMemberRole) => {
		if (role === member.role) return;
		setBusyUserId(member.userId);
		try {
			await api.organizations.updateMember(orgId, member.userId, { role });
			setMembers((prev) => prev.map((m) => (m.userId === member.userId ? { ...m, role } : m)));
			toast.success("Role Updated", `${member.name} is now ${role}.`);
		} catch (err) {
			console.warn("Role update failed:", err);
			toast.error("Update Failed", err instanceof Error ? err.message : "Could not update the member role.");
		} finally {
			setBusyUserId(null);
		}
	};

	const handleStatusToggle = async (member: OrgMemberListItem) => {
		if (busyUserId) return;
		const nextStatus: OrgMemberStatus = member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
		setBusyUserId(member.userId);
		try {
			await api.organizations.updateMember(orgId, member.userId, { status: nextStatus });
			toast.success(
				nextStatus === "ACTIVE" ? "Member Reactivated" : "Member Deactivated",
				`${member.name} is now ${nextStatus.toLowerCase()}.`
			);
			refresh();
		} catch (err) {
			console.warn("Status update failed:", err);
			toast.error("Update Failed", err instanceof Error ? err.message : "Could not update the member status.");
		} finally {
			setBusyUserId(null);
		}
	};

	const handleRemove = async () => {
		if (!removeTarget || removing) return;
		setRemoving(true);
		try {
			await api.organizations.deleteMember(orgId, removeTarget.userId);
			toast.success("Member Removed", `${removeTarget.name} was removed from ${orgCode}.`);
			setRemoveTarget(null);
			refresh();
		} catch (err) {
			console.warn("Member removal failed:", err);
			toast.error("Remove Failed", err instanceof Error ? err.message : "Could not remove the member.");
		} finally {
			setRemoving(false);
		}
	};

	const countSummary = useMemo(
		() => `${counts.active} active${counts.inactive ? ` · ${counts.inactive} inactive` : ""}`,
		[counts]
	);

	return (
		<div className="space-y-5 text-left">
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div>
					<p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Member Roster</p>
					<p className="text-xs font-bold text-gray-500 dark:text-gray-400 mt-1">{countSummary}</p>
				</div>
				{canManage ? (
					<button
						type="button"
						onClick={() => setShowAdd(true)}
						className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 dark:bg-primary-800 px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-white hover:bg-black dark:hover:bg-primary-700 transition-colors shadow-lg shadow-primary-900/10"
					>
						<UserPlus size={14} />
						Add Member
					</button>
				) : null}
			</div>

			<div className="flex flex-col sm:flex-row gap-3">
				<div className="relative flex-1">
					<div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
						<Search size={15} className="text-gray-400" />
					</div>
					<input
						type="text"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Search by name, student ID, or login..."
						className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-gray-800 border-none rounded-lg text-sm font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:ring-2 focus:ring-primary-900/10"
					/>
				</div>
				<Select
					value={roleFilter}
					onChange={(e) => setRoleFilter(e.target.value as OrgMemberRole | "")}
					className="sm:w-40 [&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50 dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:text-xs [&>div>select]:font-bold"
				>
					<option value="">All Roles</option>
					{ROLE_OPTIONS.map((role) => (
						<option key={role} value={role}>{role}</option>
					))}
				</Select>
				<Select
					value={statusFilter}
					onChange={(e) => setStatusFilter(e.target.value as OrgMemberStatus | "")}
					className="sm:w-40 [&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50 dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:text-xs [&>div>select]:font-bold"
				>
					<option value="">All Statuses</option>
					<option value="ACTIVE">Active</option>
					<option value="INACTIVE">Inactive</option>
				</Select>
			</div>

			{error ? (
				<div className="flex items-center gap-3 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400">
					<AlertTriangle size={18} />
					<p className="text-xs font-bold">{error}</p>
				</div>
			) : null}

			<div className="border border-gray-100 dark:border-gray-800 rounded-lg overflow-hidden">
				<div className="overflow-x-auto max-h-[380px] overflow-y-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead className="sticky top-0 z-10">
							<tr className="bg-gray-50 dark:bg-gray-800/80">
								<th className="px-4 py-3 text-[9px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Member</th>
								<th className="px-4 py-3 text-[9px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Course</th>
								{canManage ? (
									<th className="px-4 py-3 text-[9px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Role</th>
								) : null}
								<th className="px-4 py-3 text-[9px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Status</th>
								<th className="px-4 py-3 text-[9px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Joined</th>
								<th className="px-4 py-3 text-[9px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Actions</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{loading ? (
								<tr>
									<td colSpan={canManage ? 6 : 5} className="px-6 py-16 text-center">
										<Loader2 size={26} className="mx-auto mb-3 animate-spin text-gray-300" />
										<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Loading Members...</p>
									</td>
								</tr>
							) : members.length === 0 ? (
								<tr>
									<td colSpan={canManage ? 6 : 5} className="px-6 py-16 text-center">
										<Users size={30} className="mx-auto mb-3 text-gray-300 dark:text-gray-600" />
										<p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
											{debouncedSearch || roleFilter || statusFilter ? "No members match these filters" : "No members yet"}
										</p>
									</td>
								</tr>
							) : (
								members.map((member) => (
									<tr key={member.id} className="hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors">
										<td className="whitespace-nowrap px-4 py-3">
											<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{member.name || member.studentId}</p>
											<p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">{member.studentId}</p>
										</td>
										<td className="whitespace-nowrap px-4 py-3">
											<span className="text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wide">
												{member.course || "N/A"}
												{member.year ? ` · ${member.year}` : ""}
											</span>
										</td>
										{canManage ? (
											<td className="whitespace-nowrap px-4 py-3">
												<select
													value={member.role}
													disabled={busyUserId === member.userId}
													onChange={(e) => handleRoleChange(member, e.target.value as OrgMemberRole)}
													className={`rounded-lg px-2.5 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset border-none cursor-pointer disabled:opacity-50 ${ROLE_BADGE[member.role] ?? ROLE_BADGE.MEMBER}`}
													aria-label={`Role for ${member.name}`}
												>
													{ROLE_OPTIONS.map((role) => (
														<option key={role} value={role} className="bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100">{role}</option>
													))}
												</select>
											</td>
										) : null}
										<td className="whitespace-nowrap px-4 py-3">
											<button
												type="button"
												onClick={() => handleStatusToggle(member)}
												disabled={!canManage || busyUserId === member.userId}
												className={`inline-flex rounded-lg px-3 py-1.5 text-[9px] font-black uppercase tracking-widest ring-1 ring-inset transition-colors disabled:cursor-default ${
													member.status === "ACTIVE"
														? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 ring-green-600/20"
														: "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 ring-gray-300 dark:ring-gray-700"
												}`}
												title={canManage ? "Toggle member access to org requirements" : undefined}
											>
												{member.status}
											</button>
										</td>
										<td className="whitespace-nowrap px-4 py-3 text-[10px] font-bold text-gray-400 uppercase tracking-widest">
											{new Date(member.joinedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
										</td>
										<td className="whitespace-nowrap px-4 py-3 text-right">
											<div className="inline-flex items-center gap-1.5">
												<button
													type="button"
													onClick={() => onOpenMember(member.userId)}
													className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[9px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all"
													title="Open the student's profile"
												>
													<ExternalLink size={12} />
													Open
												</button>
												{canManage ? (
													<button
														type="button"
														onClick={() => setRemoveTarget(member)}
														disabled={busyUserId === member.userId}
														className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-40"
														title={`Remove ${member.name}`}
														aria-label={`Remove ${member.name}`}
													>
														<Trash2 size={14} />
													</button>
												) : null}
											</div>
										</td>
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>
				<TablePagination
					page={page}
					totalPages={totalPages}
					totalItems={total}
					pageSize={PAGE_SIZE}
					onPageChange={setPage}
				/>
			</div>

			<p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">
				Removing a member clears this org's outstanding requirements for them; cleared history is kept.
			</p>

			{canManage ? (
				<AddOrgMemberModal
					show={showAdd}
					onClose={() => setShowAdd(false)}
					orgCode={orgCode}
					onMemberAdded={refresh}
				/>
			) : null}

			<CustomModal
				show={Boolean(removeTarget)}
				onClose={() => {
					if (!removing) setRemoveTarget(null);
				}}
				title="Remove Member"
				subtitle={removeTarget ? `${removeTarget.name} (${removeTarget.studentId})` : undefined}
				icon={AlertTriangle}
				iconColor="text-red-600"
			>
				<div className="space-y-6 text-left">
					<p className="text-sm font-medium text-gray-600 dark:text-gray-300">
						Remove <span className="font-bold text-gray-900 dark:text-gray-100">{removeTarget?.name}</span> from {orgCode}? Their outstanding requirements for this organization will be withdrawn. Cleared records stay on file for audits.
					</p>
					<div className="flex justify-end gap-3">
						<Button color="gray" onClick={() => setRemoveTarget(null)} disabled={removing} className="rounded-lg uppercase text-[10px] font-black tracking-widest">
							Cancel
						</Button>
						<Button color="failure" onClick={handleRemove} disabled={removing} className="rounded-lg uppercase text-[10px] font-black tracking-widest bg-red-600 hover:bg-red-700">
							<Trash2 size={14} className="mr-2" />
							{removing ? "Removing..." : "Remove Member"}
						</Button>
					</div>
				</div>
			</CustomModal>
		</div>
	);
};

export default OrgMembersPanel;
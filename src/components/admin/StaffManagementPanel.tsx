import React, { useEffect, useState, useCallback } from "react";
import { Card } from "flowbite-react";
import {
	Plus,
	UserCheck,
	UserX,
	KeyRound,
	PencilLine,
	ShieldCheck,
	Shield,
	RefreshCw,
	AlertCircle,
	X,
	Lock,
} from "lucide-react";
import {
	api,
	type StaffAccountItem,
	type CreateStaffAccountPayload,
	type UpdateStaffAccountPayload,
} from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import TablePagination, { usePagination } from "../shared/TablePagination";

const StaffManagementPanel: React.FC = () => {
	const { user: currentUser } = useAuth();
	const toast = useToast();

	const [staff, setStaff] = useState<StaffAccountItem[] | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const { page, setPage, totalPages, totalItems, pageSize, paginatedItems: paginatedStaff } = usePagination(staff ?? []);

	// Modals
	const [showCreateModal, setShowCreateModal] = useState(false);
	const [editingStaff, setEditingStaff] = useState<StaffAccountItem | null>(null);
	const [resettingStaff, setResettingStaff] = useState<StaffAccountItem | null>(null);

	// Form states
	const [saving, setSaving] = useState(false);
	const [formData, setFormData] = useState<CreateStaffAccountPayload>({
		loginId: "",
		password: "",
		firstName: "",
		lastName: "",
		email: "",
		department: "Student Affairs and Services",
		role: "Admin",
		bio: "SAS Personnel",
	});

	const [editData, setEditData] = useState<UpdateStaffAccountPayload>({
		firstName: "",
		lastName: "",
		email: "",
		department: "",
		role: "Admin",
		bio: "",
	});

	const [newPassword, setNewPassword] = useState("");

	const fetchStaff = useCallback(async () => {
		try {
			const data = await api.settings.getStaff();
			setStaff(data);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not load staff accounts");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		fetchStaff();
	}, [fetchStaff]);

	const handleCreate = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!formData.loginId || !formData.password || !formData.firstName || !formData.lastName) {
			toast.warning("Validation Error", "Please fill in all required fields");
			return;
		}
		if (formData.password.length < 6) {
			toast.warning("Validation Error", "Password must be at least 6 characters");
			return;
		}

		setSaving(true);
		try {
			const created = await api.settings.createStaff(formData);
			setStaff((prev) => (prev ? [...prev, created] : [created]));
			setShowCreateModal(false);
			setFormData({
				loginId: "",
				password: "",
				firstName: "",
				lastName: "",
				email: "",
				department: "Student Affairs and Services",
				role: "Admin",
				bio: "SAS Personnel",
			});
			toast.success("Staff Account Created", `Account for ${created.loginId} created successfully`);
		} catch (err) {
			toast.error("Creation Failed", err instanceof Error ? err.message : "Failed to create staff account");
		} finally {
			setSaving(false);
		}
	};

	const handleUpdate = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!editingStaff) return;

		setSaving(true);
		try {
			const updated = await api.settings.updateStaff(editingStaff.id, editData);
			setStaff((prev) => prev?.map((s) => (s.id === updated.id ? updated : s)) ?? null);
			setEditingStaff(null);
			toast.success("Profile Updated", `Updated profile for ${updated.loginId}`);
		} catch (err) {
			toast.error("Update Failed", err instanceof Error ? err.message : "Failed to update staff account");
		} finally {
			setSaving(false);
		}
	};

	const handleToggleStatus = async (staffMember: StaffAccountItem) => {
		if (staffMember.id === currentUser?.id) {
			toast.warning("Action Prohibited", "You cannot deactivate your own account");
			return;
		}

		const nextStatus = !staffMember.isActive;
		const actionWord = nextStatus ? "reactivate" : "deactivate";
		if (!window.confirm(`Are you sure you want to ${actionWord} the account for ${staffMember.loginId}?`)) {
			return;
		}

		try {
			const updated = await api.settings.updateStaff(staffMember.id, { isActive: nextStatus });
			setStaff((prev) => prev?.map((s) => (s.id === updated.id ? updated : s)) ?? null);
			toast.success(
				"Status Updated",
				`Staff account ${staffMember.loginId} ${nextStatus ? "reactivated" : "deactivated"}`
			);
		} catch (err) {
			toast.error("Action Failed", err instanceof Error ? err.message : "Failed to change account status");
		}
	};

	const handleResetPassword = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!resettingStaff) return;
		if (newPassword.length < 6) {
			toast.warning("Validation Error", "Password must be at least 6 characters");
			return;
		}

		setSaving(true);
		try {
			await api.settings.resetStaffPassword(resettingStaff.id, newPassword);
			setResettingStaff(null);
			setNewPassword("");
			toast.success("Password Reset", `Password for ${resettingStaff.loginId} reset successfully`);
		} catch (err) {
			toast.error("Reset Failed", err instanceof Error ? err.message : "Failed to reset password");
		} finally {
			setSaving(false);
		}
	};

	const openEditModal = (staffMember: StaffAccountItem) => {
		setEditingStaff(staffMember);
		setEditData({
			firstName: staffMember.firstName || "",
			lastName: staffMember.lastName || "",
			email: staffMember.email || "",
			department: staffMember.department || "",
			role: staffMember.role,
			bio: staffMember.bio || "",
		});
	};

	return (
		<div className="space-y-6">
			{/* Action Header */}
			<div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
				<div>
					<h2 className="text-xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
						SAS Personnel Directory
					</h2>
					<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-0.5">
						Manage administrator credentials, roles, and authorization status
					</p>
				</div>
				<div className="flex items-center gap-3">
					<button
						type="button"
						onClick={fetchStaff}
						disabled={loading}
						className="p-2.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors shadow-xs"
						title="Refresh directory"
					>
						<RefreshCw size={16} className={loading ? "animate-spin" : ""} />
					</button>
					<button
						type="button"
						onClick={() => setShowCreateModal(true)}
						className="flex items-center gap-2 px-4 py-2.5 bg-primary-900 hover:bg-primary-800 text-white text-xs font-black uppercase tracking-wider rounded-lg transition-all shadow-md shadow-primary-900/20 active:scale-95"
					>
						<Plus size={16} />
						New Staff Account
					</button>
				</div>
			</div>

			{/* Error State */}
			{error && (
				<div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 flex items-center gap-3 text-red-700 dark:text-red-400 text-xs font-medium">
					<AlertCircle size={16} className="shrink-0" />
					<p>{error}</p>
				</div>
			)}

			{/* Staff Table */}
			<Card className="border border-gray-200 dark:border-gray-800 shadow-xs overflow-hidden">
				<div className="overflow-x-auto">
					<table className="w-full text-left text-xs">
						<thead className="bg-gray-50 dark:bg-gray-900/50 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100 dark:border-gray-800">
							<tr>
								<th className="py-3.5 px-4">Staff Member</th>
								<th className="py-3.5 px-4">Account ID</th>
								<th className="py-3.5 px-4">Role</th>
								<th className="py-3.5 px-4">Department / Office</th>
								<th className="py-3.5 px-4">Status</th>
								<th className="py-3.5 px-4 text-right">Actions</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-medium">
							{loading && !staff ? (
								<tr>
									<td colSpan={6} className="text-center py-10 text-gray-400">
										<RefreshCw size={24} className="animate-spin mx-auto mb-2 text-primary-900" />
										Loading SAS staff list...
									</td>
								</tr>
							) : staff && staff.length > 0 ? (
								paginatedStaff.map((s) => {
									const isMe = s.id === currentUser?.id;
									return (
										<tr
											key={s.id}
											className={`hover:bg-gray-50/75 dark:hover:bg-gray-800/50 transition-colors ${
												!s.isActive ? "opacity-60 bg-gray-50/30 dark:bg-gray-900/30" : ""
											}`}
										>
											<td className="py-3 px-4">
												<div className="flex items-center gap-3">
													<div className="w-8 h-8 rounded-full bg-primary-900/10 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 flex items-center justify-center font-black text-xs">
														{(s.firstName?.[0] || "S") + (s.lastName?.[0] || "A")}
													</div>
													<div>
														<p className="font-bold text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
															{s.firstName || s.lastName
																? `${s.firstName || ""} ${s.lastName || ""}`.trim()
																: "SAS Officer"}
															{isMe && (
																<span className="px-1.5 py-0.5 text-[9px] font-bold bg-primary-100 dark:bg-primary-900/30 text-primary-900 dark:text-primary-300 rounded">
																	You
																</span>
															)}
														</p>
														<p className="text-[10px] text-gray-400 font-normal truncate max-w-xs">
															{s.bio || "Staff"}
														</p>
													</div>
												</div>
											</td>
											<td className="py-3 px-4 font-mono font-bold text-gray-700 dark:text-gray-300">
												{s.loginId}
											</td>
											<td className="py-3 px-4">
												<span
													className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider border ${
														s.role === "SuperAdmin"
															? "bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-400 border-purple-200 dark:border-purple-800"
															: "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800"
													}`}
												>
													{s.role === "SuperAdmin" ? <ShieldCheck size={12} /> : <Shield size={12} />}
													{s.role}
												</span>
											</td>
											<td className="py-3 px-4 text-gray-600 dark:text-gray-400">
												{s.department || "Student Affairs"}
											</td>
											<td className="py-3 px-4">
												<span
													className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
														s.isActive
															? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400"
															: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
													}`}
												>
													<span
														className={`w-1.5 h-1.5 rounded-full ${
															s.isActive ? "bg-emerald-500" : "bg-red-500"
														}`}
													/>
													{s.isActive ? "Active" : "Deactivated"}
												</span>
											</td>
											<td className="py-3 px-4 text-right">
												<div className="flex items-center justify-end gap-1">
													<button
														type="button"
														onClick={() => openEditModal(s)}
														className="p-1.5 rounded-lg text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
														title="Edit staff details"
													>
														<PencilLine size={14} />
													</button>
													<button
														type="button"
														onClick={() => {
															setResettingStaff(s);
															setNewPassword("");
														}}
														className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
														title="Reset password"
													>
														<KeyRound size={14} />
													</button>
													{!isMe && (
														<button
															type="button"
															onClick={() => handleToggleStatus(s)}
															className={`p-1.5 rounded-lg transition-colors ${
																s.isActive
																	? "text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
																	: "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
															}`}
															title={s.isActive ? "Deactivate account" : "Reactivate account"}
														>
															{s.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
														</button>
													)}
												</div>
											</td>
										</tr>
									);
								})
							) : (
								<tr>
									<td colSpan={6} className="text-center py-8 text-gray-400">
										No SAS staff accounts found.
									</td>
								</tr>
							)}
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

			{/* Create Staff Modal */}
			{showCreateModal && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
					<div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
						<div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
							<h3 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-wider">
								Add SAS Staff Account
							</h3>
							<button
								type="button"
								onClick={() => setShowCreateModal(false)}
								className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
							>
								<X size={18} />
							</button>
						</div>

						<form onSubmit={handleCreate} className="p-6 space-y-4">
							<div className="grid grid-cols-2 gap-3">
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
										First Name *
									</label>
									<input
										type="text"
										required
										value={formData.firstName}
										onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
										placeholder="e.g. Maria"
										className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
									/>
								</div>
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
										Last Name *
									</label>
									<input
										type="text"
										required
										value={formData.lastName}
										onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
										placeholder="e.g. Santos"
										className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
									/>
								</div>
							</div>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
									Login / Account ID *
								</label>
								<input
									type="text"
									required
									value={formData.loginId}
									onChange={(e) => setFormData({ ...formData, loginId: e.target.value })}
									placeholder="e.g. SAS-MSANTOS or ADM101"
									className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 font-mono focus:outline-none focus:ring-2 focus:ring-primary-900"
								/>
							</div>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
									Admin Email
								</label>
								<input
									type="email"
									value={formData.email || ""}
									onChange={(e) => setFormData({ ...formData, email: e.target.value })}
									placeholder="e.g. admin@omsc.edu.ph"
									className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
								/>
							</div>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
									Initial Password * (min 6 chars)
								</label>
								<input
									type="password"
									required
									value={formData.password}
									onChange={(e) => setFormData({ ...formData, password: e.target.value })}
									placeholder="••••••••"
									className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
								/>
							</div>

							<div className="grid grid-cols-2 gap-3">
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
										Role
									</label>
									<select
										value={formData.role}
										onChange={(e) => setFormData({ ...formData, role: e.target.value as "Admin" | "SuperAdmin" })}
										className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
									>
										<option value="Admin">Admin</option>
										<option value="SuperAdmin">SuperAdmin</option>
									</select>
								</div>
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
										Department
									</label>
									<input
										type="text"
										value={formData.department}
										onChange={(e) => setFormData({ ...formData, department: e.target.value })}
										placeholder="e.g. Student Life"
										className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
									/>
								</div>
							</div>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
									Designation / Bio
								</label>
								<input
									type="text"
									value={formData.bio}
									onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
									placeholder="e.g. Clearance Officer"
									className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
								/>
							</div>

							<div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
								<button
									type="button"
									onClick={() => setShowCreateModal(false)}
									className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 rounded-lg"
								>
									Cancel
								</button>
								<button
									type="submit"
									disabled={saving}
									className="px-5 py-2 bg-primary-900 hover:bg-primary-800 text-white text-xs font-black uppercase tracking-wider rounded-lg transition-all shadow-md active:scale-95 disabled:opacity-50"
								>
									{saving ? "Creating..." : "Create Account"}
								</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Edit Staff Modal */}
			{editingStaff && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
					<div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
						<div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
							<h3 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-wider">
								Edit Staff Profile: {editingStaff.loginId}
							</h3>
							<button
								type="button"
								onClick={() => setEditingStaff(null)}
								className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
							>
								<X size={18} />
							</button>
						</div>

						<form onSubmit={handleUpdate} className="p-6 space-y-4">
							<div className="grid grid-cols-2 gap-3">
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
										First Name
									</label>
									<input
										type="text"
										value={editData.firstName}
										onChange={(e) => setEditData({ ...editData, firstName: e.target.value })}
										className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
									/>
								</div>
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
										Last Name
									</label>
									<input
										type="text"
										value={editData.lastName}
										onChange={(e) => setEditData({ ...editData, lastName: e.target.value })}
										className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
									/>
								</div>
							</div>

							<div className="grid grid-cols-2 gap-3">
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
										Role
									</label>
									<select
										value={editData.role}
										onChange={(e) => setEditData({ ...editData, role: e.target.value as "Admin" | "SuperAdmin" })}
										className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
									>
										<option value="Admin">Admin</option>
										<option value="SuperAdmin">SuperAdmin</option>
									</select>
								</div>
								<div>
									<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
										Department
									</label>
									<input
										type="text"
										value={editData.department}
										onChange={(e) => setEditData({ ...editData, department: e.target.value })}
										className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
									/>
								</div>
							</div>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
									Admin Email
								</label>
								<input
									type="email"
									value={editData.email || ""}
									onChange={(e) => setEditData({ ...editData, email: e.target.value })}
									placeholder="e.g. admin@omsc.edu.ph"
									className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
								/>
							</div>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
									Designation / Bio
								</label>
								<input
									type="text"
									value={editData.bio}
									onChange={(e) => setEditData({ ...editData, bio: e.target.value })}
									className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
								/>
							</div>

							<div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
								<button
									type="button"
									onClick={() => setEditingStaff(null)}
									className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 rounded-lg"
								>
									Cancel
								</button>
								<button
									type="submit"
									disabled={saving}
									className="px-5 py-2 bg-primary-900 hover:bg-primary-800 text-white text-xs font-black uppercase tracking-wider rounded-lg transition-all shadow-md active:scale-95 disabled:opacity-50"
								>
									{saving ? "Saving..." : "Save Changes"}
								</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Reset Password Modal */}
			{resettingStaff && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
					<div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-150">
						<div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
							<h3 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-wider flex items-center gap-2">
								<Lock size={16} className="text-amber-500" />
								Reset Password
							</h3>
							<button
								type="button"
								onClick={() => setResettingStaff(null)}
								className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
							>
								<X size={18} />
							</button>
						</div>

						<form onSubmit={handleResetPassword} className="p-6 space-y-4">
							<p className="text-xs text-gray-600 dark:text-gray-400">
								Set a new password for account{" "}
								<strong className="font-mono text-gray-900 dark:text-gray-100">
									{resettingStaff.loginId}
								</strong>
								:
							</p>

							<div>
								<label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 mb-1">
									New Temporary Password *
								</label>
								<input
									type="password"
									required
									value={newPassword}
									onChange={(e) => setNewPassword(e.target.value)}
									placeholder="Min 6 characters"
									className="w-full px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900"
								/>
							</div>

							<div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
								<button
									type="button"
									onClick={() => setResettingStaff(null)}
									className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 rounded-lg"
								>
									Cancel
								</button>
								<button
									type="submit"
									disabled={saving}
									className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider rounded-lg transition-all shadow-md active:scale-95 disabled:opacity-50"
								>
									{saving ? "Resetting..." : "Confirm Reset"}
								</button>
							</div>
						</form>
					</div>
				</div>
			)}
		</div>
	);
};

export default StaffManagementPanel;

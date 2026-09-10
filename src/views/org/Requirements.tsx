import React, { useCallback, useEffect, useState } from "react";
import { Card } from "flowbite-react";
import { ClipboardList, Plus, Trash2, Edit3, ShieldAlert, Globe, Building2 } from "lucide-react";
import AddRequirementModal, { type OrgRequirementForm } from "../../components/org/AddRequirementModal";
import { api, type RequirementDefinitionItem } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";

const Requirements: React.FC = () => {
	const { user } = useAuth();
	const toast = useToast();
	const orgCode = user?.profile.orgCode || "";

	const [reqs, setReqs] = useState<RequirementDefinitionItem[] | null>(null);
	const [globalReqs, setGlobalReqs] = useState<RequirementDefinitionItem[] | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [showAddModal, setShowAddModal] = useState(false);
	const [editingReq, setEditingReq] = useState<RequirementDefinitionItem | null>(null);
	const [saving, setSaving] = useState(false);
	const [deleting, setDeleting] = useState<string | null>(null);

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

	const handleAddOrUpdate = async (data: OrgRequirementForm) => {
		setSaving(true);
		setLoadError(null);
		try {
			if (editingReq) {
				await api.organizations.updateCustomRequirement(orgCode, editingReq.id, {
					name: data.name,
					description: data.description,
				});
				toast.success("Requirement Updated", data.name);
			} else {
				await api.organizations.createCustomRequirement(orgCode, {
					name: data.name,
					description: data.description,
				});
				toast.success("Requirement Created", data.name);
			}
			setEditingReq(null);
			await fetchRequirements();
		} catch (err) {
			setLoadError(err instanceof Error ? err.message : "Failed to save requirement");
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async (req: RequirementDefinitionItem) => {
		const confirmed = window.confirm(
			`Delete "${req.name}"?\n\nThis will remove the requirement from all member records. This cannot be undone.`
		);
		if (!confirmed) return;
		setDeleting(req.id);
		setLoadError(null);
try {
				try {
					await api.organizations.deleteCustomRequirement(orgCode, req.id);
				} catch (err) {
					const message = err instanceof Error ? err.message : "";
					if (message.includes("force") && message.includes("assigned")) {
						if (window.confirm(`${message}\n\nForce delete anyway?`)) {
							await api.organizations.deleteCustomRequirement(orgCode, req.id, true);
						} else {
							setLoadError(message);
							return;
						}
					} else {
						throw err;
					}
				}
			toast.success("Requirement Deleted", req.name);
			await fetchRequirements();
		} catch (err) {
			setLoadError(err instanceof Error ? err.message : "Failed to delete requirement");
		} finally {
			setDeleting(null);
		}
	};

	const openEdit = (req: RequirementDefinitionItem) => {
		setEditingReq(req);
		setShowAddModal(true);
	};

	return (
		<div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			{/* Action Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<ClipboardList size={160} />
				</div>

				<div className="relative z-10 flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-6">
						<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
							<ClipboardList size={32} />
						</div>
						<div className="text-left">
							<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Requirements</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Configure student compliance mandatory files</p>
						</div>
					</div>

					<div className="relative group">
						<div className="absolute -inset-0.5 bg-linear-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
						<button
							type="button"
							onClick={() => { setEditingReq(null); setShowAddModal(true); }}
							className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700"
						>
							<Plus className="h-5 w-5" />
							Add New Requirement
						</button>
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
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Start by adding a new mandatory file type</p>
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
								<div className="mt-6 sm:mt-0 flex gap-3">
									<button
										onClick={() => openEdit(requirement)}
										className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:border-primary-200 transition-all"
									>
										<Edit3 size={14} />
										Edit
									</button>
									<button
										onClick={() => handleDelete(requirement)}
										disabled={deleting === requirement.id}
										className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-red-400 dark:text-red-500 hover:text-red-600 dark:hover:text-red-400 hover:border-red-100 dark:hover:border-red-900/30 transition-all disabled:opacity-50"
									>
										<Trash2 size={14} />
										{deleting === requirement.id ? "Deleting..." : "Delete"}
									</button>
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

			<AddRequirementModal
				show={showAddModal}
				onClose={() => { setShowAddModal(false); setEditingReq(null); }}
				onSave={handleAddOrUpdate}
				editRequirement={editingReq ? { id: editingReq.id, name: editingReq.name, description: editingReq.description } : null}
				saving={saving}
			/>
		</div>
	);
};

export default Requirements;
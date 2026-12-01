import React, { useCallback, useEffect, useState } from "react";
import { Card } from "flowbite-react";
import { Button } from "flowbite-react";
import { ClipboardList, ShieldAlert, ShieldCheck, Plus, Pencil, Trash2 } from "lucide-react";
import { api, type RequirementDefinitionItem } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import CustomModal from "../../components/shared/CustomModal";

interface RequirementFormState {
	id: string | null;
	name: string;
	description: string;
}

const EMPTY_FORM: RequirementFormState = { id: null, name: "", description: "" };

const Requirements: React.FC = () => {
	const { user } = useAuth();
	const toast = useToast();
	const orgCode = user?.profile.orgCode || "";

	const [reqs, setReqs] = useState<RequirementDefinitionItem[] | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [form, setForm] = useState<RequirementFormState>(EMPTY_FORM);
	const [showForm, setShowForm] = useState(false);
	const [saving, setSaving] = useState(false);
	const [formError, setFormError] = useState<string | null>(null);
	const [deleteTarget, setDeleteTarget] = useState<RequirementDefinitionItem | null>(null);
	const [deleting, setDeleting] = useState(false);

	const fetchRequirements = useCallback(async () => {
		if (!orgCode) return;
		try {
			const list = await api.organizations.getCustomRequirements(orgCode, true);
			setReqs(list);
			setLoadError(null);
		} catch (err) {
			setLoadError(err instanceof Error ? err.message : "Could not load requirements");
		} finally {
			setLoading(false);
		}
	}, [orgCode]);

	useEffect(() => {
		let cancelled = false;
		const load = async () => {
			if (!cancelled) await fetchRequirements();
		};
		load();
		return () => {
			cancelled = true;
		};
	}, [fetchRequirements]);

	const primary = (reqs ?? []).find((r) => r.isPrimary) ?? null;
	const custom = (reqs ?? []).filter((r) => !r.isPrimary);

	const openCreate = () => {
		setForm(EMPTY_FORM);
		setFormError(null);
		setShowForm(true);
	};

	const openEdit = (req: RequirementDefinitionItem) => {
		setForm({ id: req.id, name: req.name, description: req.description ?? "" });
		setFormError(null);
		setShowForm(true);
	};

	const handleSave = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!orgCode || saving) return;
		const name = form.name.trim();
		if (!name) {
			setFormError("Requirement name is required.");
			return;
		}
		setSaving(true);
		setFormError(null);
		try {
			if (form.id) {
				await api.organizations.updateCustomRequirement(orgCode, form.id, {
					name,
					description: form.description.trim() || null,
				});
				toast.success("Requirement Updated", `"${name}" has been saved.`);
			} else {
				await api.organizations.createCustomRequirement(orgCode, {
					name,
					description: form.description.trim() || null,
				});
				toast.success("Requirement Added", `"${name}" is now assigned to its applicable students.`);
			}
			setShowForm(false);
			setForm(EMPTY_FORM);
			await fetchRequirements();
		} catch (err) {
			setFormError(err instanceof Error ? err.message : "Could not save the requirement.");
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async () => {
		if (!orgCode || !deleteTarget || deleting) return;
		setDeleting(true);
		try {
			await api.organizations.deleteCustomRequirement(orgCode, deleteTarget.id, true);
			toast.success("Requirement Deleted", `"${deleteTarget.name}" was removed.`);
			setDeleteTarget(null);
			await fetchRequirements();
		} catch (err) {
			toast.error("Delete Failed", err instanceof Error ? err.message : "Could not delete the requirement.");
		} finally {
			setDeleting(false);
		}
	};

	return (
		<div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			{/* Header */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<ClipboardList size={160} />
				</div>

				<div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
					<div className="flex items-center gap-6">
						<div className="p-4 rounded-lg bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
							<ClipboardList size={32} />
						</div>
						<div className="text-left">
							<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Requirements</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
								Your clearance requirement is set by SAS — manage your own custom requirements below
							</p>
						</div>
					</div>
					<Button onClick={openCreate} className="bg-primary-900 hover:bg-black text-white font-black uppercase tracking-widest text-xs whitespace-nowrap">
						<Plus size={16} className="mr-2" /> Add Requirement
					</Button>
				</div>

				{loadError && (
					<div className="mt-6 p-4 rounded-lg bg-red-50 dark:bg-red-900/10 text-left relative z-10">
						<p className="text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-wider">{loadError}</p>
					</div>
				)}

				{/* Primary clearance requirement */}
				<div className="mt-12 relative z-10">
					<p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 mb-3 text-left">
						Primary Clearance Requirement
					</p>
					{loading ? (
						<div className="py-10 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-xl">
							<p className="text-sm font-black text-gray-400 uppercase tracking-widest">Loading requirement…</p>
						</div>
					) : primary ? (
						<div className="rounded-xl border border-primary-100 dark:border-primary-800 bg-primary-50/40 dark:bg-primary-900/10 p-8 text-left">
							<div className="flex items-center gap-3 mb-2">
								<ShieldCheck size={18} className="text-primary-900 dark:text-primary-400" />
								<p className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{primary.name}</p>
								<span className="px-2 py-0.5 rounded-lg bg-primary-900/10 dark:bg-primary-900/30 text-[9px] font-black uppercase text-primary-900 dark:text-primary-400 tracking-widest">
									{primary.code}
								</span>
							</div>
							{primary.description ? (
								<p className="text-sm font-bold text-gray-500 dark:text-gray-400">{primary.description}</p>
							) : null}
							<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-3">
								This is the requirement your organization verifies students against. It is administered by SAS and cannot be edited here.
							</p>
						</div>
					) : (
						<div className="rounded-xl border-2 border-dashed border-gray-100 dark:border-gray-800 p-8 text-left">
							<div className="flex items-center gap-3">
								<ShieldAlert size={18} className="text-amber-500" />
								<p className="text-sm font-black text-gray-500 dark:text-gray-400 uppercase tracking-tight">
									No primary clearance requirement is configured for this organization yet
								</p>
							</div>
							<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-2">
								Ask SAS to assign one before verifying students.
							</p>
						</div>
					)}
				</div>

				{/* Custom requirements */}
				<div className="mt-10 space-y-4 relative z-10">
					<p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-left">
						Custom Requirements
					</p>
					{loading ? (
						<div className="py-20 text-center">
							<p className="text-lg font-black text-gray-400 uppercase tracking-tight">Loading requirements…</p>
						</div>
					) : custom.length === 0 ? (
						<div className="py-20 text-center border-2 border-dashed border-gray-100 dark:border-gray-800 rounded-xl">
							<ShieldAlert size={48} className="mx-auto mb-4 text-gray-300" />
							<p className="text-lg font-black text-gray-400 uppercase tracking-tight">No Custom Requirements</p>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
								Add your own requirements to have them assigned to your members
							</p>
						</div>
					) : (
						custom.map((requirement) => (
							<div
								key={requirement.id}
								className="flex flex-col sm:flex-row sm:items-center justify-between rounded-xl border border-gray-50 dark:border-gray-800 bg-gray-50/30 dark:bg-gray-800/30 p-8 hover:border-primary-100 dark:hover:border-primary-800 hover:bg-white dark:hover:bg-gray-800 hover:shadow-sm transition-all duration-300 group"
							>
								<div className="flex items-center gap-8">
									<div className="p-4 rounded-lg bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-colors duration-300 shadow-sm">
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
								<div className="flex items-center gap-2 mt-4 sm:mt-0">
									<button
										type="button"
										onClick={() => openEdit(requirement)}
										title="Edit requirement"
										className="p-3 rounded-lg border border-gray-100 dark:border-gray-700 text-gray-400 hover:text-primary-900 dark:hover:text-primary-400 hover:bg-white dark:hover:bg-gray-900 transition-colors"
									>
										<Pencil size={16} />
									</button>
									<button
										type="button"
										onClick={() => setDeleteTarget(requirement)}
										title="Delete requirement"
										className="p-3 rounded-lg border border-gray-100 dark:border-gray-700 text-gray-400 hover:text-red-600 hover:bg-white dark:hover:bg-gray-900 transition-colors"
									>
										<Trash2 size={16} />
									</button>
								</div>
							</div>
						))
					)}
				</div>
			</Card>

			<CustomModal
				show={showForm}
				onClose={() => setShowForm(false)}
				title={form.id ? "Edit Requirement" : "Add Requirement"}
				subtitle={form.id ? "Update this organization requirement" : "Assigned to the students it applies to"}
				icon={ClipboardList}
			>
				<form onSubmit={handleSave} className="space-y-6 text-left">
					<div>
						<label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 mb-2">
							Requirement Name
						</label>
						<input
							type="text"
							value={form.name}
							onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
							maxLength={200}
							placeholder="e.g. Organization Fee Receipt"
							className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm font-bold focus:ring-2 focus:ring-primary-900/10 outline-none"
						/>
					</div>
					<div>
						<label className="block text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 mb-2">
							Description (optional)
						</label>
						<textarea
							value={form.description}
							onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
							rows={3}
							placeholder="What does the student need to submit?"
							className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm font-bold focus:ring-2 focus:ring-primary-900/10 outline-none resize-none"
						/>
					</div>
					{formError && (
						<p className="p-3 rounded-lg bg-red-50 dark:bg-red-900/10 text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-wider">
							{formError}
						</p>
					)}
					<div className="flex justify-end gap-3 pt-2">
						<Button color="light" type="button" onClick={() => setShowForm(false)} className="font-black uppercase tracking-widest text-xs">
							Cancel
						</Button>
						<Button type="submit" disabled={saving} className="bg-primary-900 hover:bg-black text-white font-black uppercase tracking-widest text-xs">
							{saving ? "Saving…" : form.id ? "Save Changes" : "Add Requirement"}
						</Button>
					</div>
				</form>
			</CustomModal>

			<CustomModal
				show={Boolean(deleteTarget)}
				onClose={() => setDeleteTarget(null)}
				title="Delete Requirement"
				subtitle="This also removes every student record for it"
				icon={Trash2}
				iconColor="text-red-600"
			>
				<div className="space-y-6 text-left">
					<p className="text-sm font-bold text-gray-600 dark:text-gray-400">
						Delete <span className="font-black text-gray-900 dark:text-gray-100">{deleteTarget?.name}</span>? Student
						requirement records for this definition will be removed as well.
					</p>
					<div className="flex justify-end gap-3">
						<Button color="light" type="button" onClick={() => setDeleteTarget(null)} className="font-black uppercase tracking-widest text-xs">
							Cancel
						</Button>
						<Button color="failure" type="button" onClick={handleDelete} disabled={deleting} className="font-black uppercase tracking-widest text-xs">
							{deleting ? "Deleting…" : "Delete"}
						</Button>
					</div>
				</div>
			</CustomModal>
		</div>
	);
};

export default Requirements;

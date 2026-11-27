import React, { useState, useEffect } from "react";
import { Label, TextInput, Select } from "flowbite-react";
import { PlusCircle, CheckCircle2 } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { useAcademicConfig } from "../../hooks/useAcademicConfig";
import { type CreateRequirementDefinitionPayload, type RequirementDefinitionItem } from "../../services/api";

interface AdminRequirementModalProps {
	show: boolean;
	onClose: () => void;
	onSave: (payload: CreateRequirementDefinitionPayload) => Promise<void>;
	editingRequirement?: RequirementDefinitionItem | null;
	saving?: boolean;
}

export const AdminRequirementModal: React.FC<AdminRequirementModalProps> = ({
	show,
	onClose,
	onSave,
	editingRequirement,
	saving = false,
}) => {
	const { activePrograms } = useAcademicConfig();
	const [form, setForm] = useState({
		name: "",
		category: 'ADMINISTRATIVE' as 'ADMINISTRATIVE' | 'DEPARTMENTAL' | 'ORGANIZATION',
		targetCourse: "ALL",
		targetStatus: "ALL",
		description: "",
		isMandatory: true,
	});
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (show) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setForm(
				editingRequirement
					? {
							name: editingRequirement.name,
							category: editingRequirement.category as 'ADMINISTRATIVE' | 'DEPARTMENTAL' | 'ORGANIZATION',
							targetCourse: editingRequirement.targetCourse || "ALL",
							targetStatus: editingRequirement.targetStatus || "ALL",
							description: editingRequirement.description || "",
							isMandatory: editingRequirement.isMandatory !== false,
						}
					: {
							name: "",
							category: 'ADMINISTRATIVE',
							targetCourse: "ALL",
							targetStatus: "ALL",
							description: "",
							isMandatory: true,
						}
			);
			setError(null);
		}
	}, [editingRequirement, show]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);

		const trimmedName = form.name.trim();
		if (!trimmedName) {
			setError("Requirement title is required.");
			return;
		}

		try {
			await onSave({
				name: trimmedName,
				category: form.category,
				targetCourse: form.targetCourse === "ALL" ? null : form.targetCourse,
				targetStatus: form.targetStatus === "ALL" ? null : (form.targetStatus as 'ACTIVE' | 'DROPPED' | 'GRADUATED' | 'ON_LEAVE'),
				description: form.description.trim() || null,
				isMandatory: form.isMandatory,
			});
			onClose();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Failed to save requirement.");
		}
	};

	return (
		<CustomModal
			show={show}
			onClose={onClose}
			title={editingRequirement ? "Edit Clearance Requirement" : "Add Prescribed Requirement"}
			subtitle={editingRequirement ? "Modify requirement definition" : "Prescribe new clearance compliance obligation"}
			icon={editingRequirement ? CheckCircle2 : PlusCircle}
			maxWidth="max-w-xl"
		>
			<form onSubmit={handleSubmit} className="space-y-6 text-left">
				{error && (
					<div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 text-red-700 dark:text-red-400 text-xs">
						{error}
					</div>
				)}

				<div className="space-y-2">
					<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
						Requirement Title <span className="text-red-500">*</span>
					</Label>
					<TextInput
						placeholder="e.g. Library Clearance, Validated Student ID, SSG Membership Fee"
						value={form.name}
						onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
						required
					/>
				</div>

				<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<div className="space-y-2">
						<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
							Category
						</Label>
						<Select
							value={form.category}
							onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value as 'ADMINISTRATIVE' | 'DEPARTMENTAL' | 'ORGANIZATION' }))}
						>
							<option value="ADMINISTRATIVE">Administrative (SAS / Registrar)</option>
							<option value="DEPARTMENTAL">Departmental (Dean / Lab / Clinic)</option>
							<option value="ORGANIZATION">Organization (SSG / Club)</option>
						</Select>
					</div>

					<div className="space-y-2">
						<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
							Applicable Program
						</Label>
						<Select
							value={form.targetCourse}
							onChange={(e) => setForm((prev) => ({ ...prev, targetCourse: e.target.value }))}
						>
							<option value="ALL">Universal (All Programs)</option>
							{activePrograms.map((c) => (
								<option key={c.code} value={c.code}>
									{c.code} ({c.name})
								</option>
							))}
						</Select>
					</div>
				</div>

				<div className="space-y-2">
					<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
						Applicable Student Status
					</Label>
					<Select
						value={form.targetStatus}
						onChange={(e) => setForm((prev) => ({ ...prev, targetStatus: e.target.value }))}
					>
						<option value="ALL">All Students</option>
						<option value="ACTIVE">Active</option>
						<option value="GRADUATED">Graduated / Alumni (e.g. yearbook claim)</option>
						<option value="ON_LEAVE">On Leave</option>
						<option value="DROPPED">Dropped</option>
					</Select>
				</div>

				<div className="space-y-2">
					<Label className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
						Compliance Instructions & Guidelines
					</Label>
					<TextInput
						placeholder="e.g. Return all borrowed books and settle fines before validation."
						value={form.description}
						onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
					/>
				</div>

				<div className="flex items-center gap-3 pt-2">
					<input
						type="checkbox"
						id="isMandatory"
						checked={form.isMandatory}
						onChange={(e) => setForm((prev) => ({ ...prev, isMandatory: e.target.checked }))}
						className="w-4 h-4 rounded border-gray-300 dark:border-gray-700 text-primary-900 focus:ring-primary-900/30 dark:bg-gray-800"
					/>
					<label htmlFor="isMandatory" className="text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300 cursor-pointer select-none">
						Mandatory for Clearance 100% Completion
					</label>
				</div>

				<div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
					<button
						type="button"
						onClick={onClose}
						disabled={saving}
						className="px-5 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={saving}
						className="px-6 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider bg-primary-900 dark:bg-primary-500 text-white dark:text-gray-900 hover:opacity-95 disabled:opacity-50 transition shadow-md"
					>
						{saving ? "Saving..." : editingRequirement ? "Save Changes" : "Create Requirement"}
					</button>
				</div>
			</form>
		</CustomModal>
	);
};

export default AdminRequirementModal;

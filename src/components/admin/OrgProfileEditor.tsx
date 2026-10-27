import React, { useState, useEffect } from "react";
import { Label, TextInput, Button, Select } from "flowbite-react";
import { Save, Building2, Globe, AlertTriangle, Trash2 } from "lucide-react";
import type { User } from "../../types/auth";
import CustomModal from "../shared/CustomModal";

interface OrgProfileEditorProps {
	org: User | null;
	onClose: () => void;
	onSave?: (updatedOrg: User) => void;
	onDelete?: (org: User) => void;
}

const STATUS_OPTIONS = ["ACTIVE", "INACTIVE"] as const;

const OrgProfileEditor: React.FC<OrgProfileEditorProps> = ({ org, onClose, onSave, onDelete }) => {
	const [orgName, setOrgName] = useState<string>("");
	const [category, setCategory] = useState<string>("Academic Organization");
	const [status, setStatus] = useState<string>("ACTIVE");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (org) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setOrgName(org.profile.orgName || "");
			setCategory(org.profile.category || "Academic Organization");
			setStatus(org.profile.status || "ACTIVE");
			setError(null);
		}
	}, [org]);

	if (!org) return null;

	const handleSave = async () => {
		if (!orgName.trim()) {
			setError("Organization name is required.");
			return;
		}

		setSaving(true);
		setError(null);
		try {
			const updatedOrg: User = {
				...org,
				profile: {
					...org.profile,
					orgName,
					category,
					status,
				},
			};
			if (onSave) {
				await onSave(updatedOrg);
			}
			onClose();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not update the organization.");
		} finally {
			setSaving(false);
		}
	};

	const inputClass = "[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";
	const selectClass = "[&>div>select]:rounded-2xl [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100";
	const labelClass = "text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1";

	return (
		<CustomModal 
			show={!!org} 
			onClose={onClose} 
			title="Organization Profile"
			subtitle={`Organization ID: ${org.orgId}`}
			icon={Building2}
		>
			<div className="space-y-10 text-left animate-in fade-in slide-in-from-bottom-4 duration-300">
				{/* Identity Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<Building2 size={14} />
						Organization Identity
					</div>
					<div className="space-y-3">
						<Label className={labelClass}>Organization Name</Label>
						<TextInput 
							value={orgName}
							onChange={(e) => setOrgName(e.target.value)}
							className={inputClass} 
						/>
					</div>
				</div>

				{/* Classification Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<Globe size={14} />
						Classification & Category
					</div>
					<div className="space-y-3">
						<Label className={labelClass}>Main Category</Label>
						<Select 
							value={category}
							onChange={(e) => setCategory(e.target.value)}
							className={selectClass}
						>
							<option className="dark:bg-gray-900">Academic Organization</option>
							<option className="dark:bg-gray-900">Club</option>
							<option className="dark:bg-gray-900">Office</option>
						</Select>
					</div>
				</div>

				{/* Status Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<AlertTriangle size={14} />
						Access Control
					</div>
					<div className="space-y-3">
						<Label className={labelClass}>Current Status</Label>
						<Select 
							value={status}
							onChange={(e) => setStatus(e.target.value)}
							className={selectClass}
						>
							{STATUS_OPTIONS.map((opt) => (
								<option key={opt} value={opt} className="dark:bg-gray-900">
									{opt.charAt(0) + opt.slice(1).toLowerCase()}
								</option>
							))}
						</Select>
					</div>
				</div>

				{error ? (
					<div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-2xl px-5 py-4">
						<AlertTriangle size={18} />
						<p className="text-xs font-bold">{error}</p>
					</div>
				) : null}

				{/* Action Footer */}
				<div className="pt-6 flex flex-col sm:flex-row gap-3">
					{onDelete ? (
						<Button
							color="failure"
							onClick={() => {
								onClose();
								onDelete(org);
							}}
							className="rounded-2xl border-none uppercase text-[10px] font-black tracking-widest bg-red-600 hover:bg-red-700 text-white"
						>
							<Trash2 className="h-4 w-4 mr-2" />
							Remove
						</Button>
					) : null}
					<Button 
						color="gray" 
						onClick={onClose} 
						className="flex-1 rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest transition-all hover:bg-gray-100 dark:hover:bg-gray-700"
					>
						Cancel
					</Button>
					<Button 
						className="flex-1 bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest shadow-lg shadow-primary-900/20 transition-all active:scale-95"
						onClick={handleSave}
						disabled={saving}
					>
						<Save className="h-4 w-4 mr-2" />
						{saving ? "Saving..." : "Update Info"}
					</Button>
				</div>
			</div>
		</CustomModal>
	);
};

export default OrgProfileEditor;
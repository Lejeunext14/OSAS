import React, { useState, useEffect } from "react";
import { Label, TextInput, Button, Select } from "flowbite-react";
import { Save, Building2, Globe, AlertTriangle, Trash2, Users } from "lucide-react";
import type { User } from "../../types/auth";
import CustomModal from "../shared/CustomModal";
import OrgMembersPanel from "../org/OrgMembersPanel";

interface OrgProfileEditorProps {
	org: User | null;
	onClose: () => void;
	onSave?: (updatedOrg: User) => void;
	onDelete?: (org: User) => void;
	onOpenMember?: (userId: string) => void;
	initialTab?: "profile" | "members";
}

const STATUS_OPTIONS = ["ACTIVE", "INACTIVE"] as const;

const OrgProfileEditor: React.FC<OrgProfileEditorProps> = ({ org, onClose, onSave, onDelete, onOpenMember, initialTab = "profile" }) => {
	const [tab, setTab] = useState<"profile" | "members">(initialTab);
	const [orgName, setOrgName] = useState<string>("");
	const [email, setEmail] = useState<string>("");
	const [category, setCategory] = useState<string>("Academic Organization");
	const [status, setStatus] = useState<string>("ACTIVE");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (org) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setOrgName(org.profile.orgName || "");
			setEmail(org.profile.email || "");
			setCategory(org.profile.category || "Academic Organization");
			setStatus(org.profile.status || "ACTIVE");
			setError(null);
			setTab(initialTab);
		}
	}, [org, initialTab]);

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
					email: email.trim() || null,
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

	const inputClass = "[&>div>input]:rounded-lg [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";
	const selectClass = "[&>div>select]:rounded-lg [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100";
	const labelClass = "text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1";

	return (
		<CustomModal 
			show={!!org} 
			onClose={onClose} 
			title={tab === "members" ? "Organization Members" : "Organization Profile"}
			subtitle={`Organization ID: ${org.orgId}`}
			icon={tab === "members" ? Users : Building2}
			maxWidth="max-w-3xl"
		>
			<div className="flex gap-2 mb-8 p-1.5 rounded-lg bg-gray-50 dark:bg-gray-800/60 shrink-0">
				{(["profile", "members"] as const).map((value) => (
					<button
						key={value}
						type="button"
						onClick={() => setTab(value)}
						className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-[10px] font-black uppercase tracking-widest transition-colors ${
							tab === value
								? "bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm"
								: "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
						}`}
					>
						{value === "profile" ? <Building2 size={14} /> : <Users size={14} />}
						{value === "profile" ? "Profile" : "Members"}
					</button>
				))}
			</div>

			{tab === "members" ? (
				<OrgMembersPanel
					orgId={org.id}
					orgCode={org.orgId || ""}
					onOpenMember={(userId) => onOpenMember?.(userId)}
					canManage
				/>
			) : (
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
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div className="space-y-3">
							<Label className={labelClass}>Username / Login ID</Label>
							<TextInput
								value={(org as User & { loginId?: string }).loginId || `ORG-${org.orgId || ""}`}
								disabled
								className={inputClass}
							/>
						</div>
						<div className="space-y-3">
							<Label className={labelClass}>Organization Email</Label>
							<TextInput
								type="email"
								placeholder="org@omsc.edu.ph"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								className={inputClass}
							/>
						</div>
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
					<div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-5 py-4">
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
							className="rounded-lg border-none uppercase text-[10px] font-black tracking-widest bg-red-600 hover:bg-red-700 text-white"
						>
							<Trash2 className="h-4 w-4 mr-2" />
							Remove
						</Button>
					) : null}
					<Button 
						color="gray" 
						onClick={onClose} 
						className="flex-1 rounded-lg border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest transition-all hover:bg-gray-100 dark:hover:bg-gray-700"
					>
						Cancel
					</Button>
					<Button 
						className="flex-1 bg-primary-900 hover:bg-black rounded-lg uppercase text-[10px] font-black tracking-widest shadow-lg shadow-primary-900/20 transition-all active:scale-95"
						onClick={handleSave}
						disabled={saving}
					>
						<Save className="h-4 w-4 mr-2" />
						{saving ? "Saving..." : "Update Info"}
					</Button>
				</div>
			</div>
			)}
		</CustomModal>
	);
};

export default OrgProfileEditor;
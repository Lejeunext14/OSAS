import React, { useState, useEffect } from "react";
import { Label, TextInput, Button, Select } from "flowbite-react";
import { Settings, Save, ShieldCheck, Building2, Globe } from "lucide-react";
import type { User } from "../../types/auth";
import CustomModal from "../shared/CustomModal";

interface OrgProfileEditorProps {
	org: User | null;
	onClose: () => void;
	onSave?: (updatedOrg: User) => void;
}

const OrgProfileEditor: React.FC<OrgProfileEditorProps> = ({ org, onClose, onSave }) => {
	const [status, setStatus] = useState<string>("Active");

	// Sync internal status when org prop changes
	useEffect(() => {
		if (org?.profile.status) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setStatus(org.profile.status);
		}
	}, [org]);

	if (!org) return null;

	const handleSave = () => {
		if (onSave) {
			onSave({
				...org,
				profile: {
					...org.profile,
					status
				}
			});
		}
		onClose();
	};

	const statusOptions = [
		{ label: "Active", color: "bg-green-500" },
		{ label: "Suspended", color: "bg-red-500" },
		{ label: "Pending", color: "bg-amber-500" }
	];

	const inputClass = "[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";
	const selectClass = "[&>div>select]:rounded-2xl [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50/50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800/50 dark:[&>div>select]:border-gray-700 dark:[&>div>select]:text-gray-100";
	const labelClass = "text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1";

	return (
		<CustomModal 
			show={!!org} 
			onClose={onClose} 
			title="Group Configuration"
			subtitle={`Institutional ID: ${org.accountId}`}
			icon={Settings}
		>
			<div className="space-y-10 text-left animate-in fade-in slide-in-from-bottom-4 duration-300">
				{/* Identity Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<Building2 size={14} />
						Organization Identity
					</div>
					<div className="space-y-3">
						<Label className={labelClass} >Organization Name</Label>
						<TextInput 
							defaultValue={org.profile.orgName}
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
					<div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
						<div className="space-y-3">
							<Label className={labelClass} >Main Category</Label>
							<Select 
								defaultValue={org.profile.category}
								className={selectClass}
							>
								<option className="dark:bg-gray-900">Student Government</option>
								<option className="dark:bg-gray-900">Academic Organization</option>
								<option className="dark:bg-gray-900">Religious Group</option>
								<option className="dark:bg-gray-900">Socio-Civic</option>
							</Select>
						</div>
						<div className="space-y-3">
							<Label className={labelClass} >Access Level</Label>
							<TextInput 
								defaultValue={org.profile.accessLevel}
								className={inputClass} 
							/>
						</div>
					</div>
				</div>
				
				{/* Status Section */}
				<div className="space-y-6">
					<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">
						<ShieldCheck size={14} />
						Access Control
					</div>
					<div className="grid grid-cols-3 gap-3">
						{statusOptions.map((opt) => (
							<button
								key={opt.label}
								type="button"
								onClick={() => setStatus(opt.label)}
								className={`relative p-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 border group ${status === opt.label
										? "bg-white dark:bg-gray-800 border-primary-900 dark:border-primary-400 shadow-xl shadow-primary-900/10 ring-4 ring-primary-900/5 dark:ring-primary-400/5"
										: "bg-gray-50 dark:bg-gray-800/50 text-gray-400 dark:text-gray-500 border-transparent hover:border-gray-200 dark:hover:border-gray-700"
									}`}
							>
								<div className="flex flex-col items-center gap-3">
									<div className={`h-2 w-2 rounded-full ${opt.color} ${status === opt.label ? 'scale-125' : 'opacity-40 group-hover:opacity-100'} transition-all`} />
									<span className={status === opt.label ? "text-gray-900 dark:text-gray-100" : ""}>{opt.label}</span>
								</div>
							</button>
						))}
					</div>
				</div>

				{/* Action Footer */}
				<div className="pt-6 flex gap-4">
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
					>
						<Save className="h-4 w-4 mr-2" />
						Update Group
					</Button>
				</div>
			</div>
		</CustomModal>
	);
};

export default OrgProfileEditor;

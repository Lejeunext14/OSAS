import React, { useState } from "react";
import { Settings as SettingsIcon, ClipboardList, ShieldAlert } from "lucide-react";
import RequirementDefinitionsPanel from "../../components/admin/RequirementDefinitionsPanel";
import StaffManagementPanel from "../../components/admin/StaffManagementPanel";
import { useAuth } from "../../context/AuthContext";

type SettingsTab = "requirements" | "staff";

const Settings: React.FC = () => {
	const { user } = useAuth();
	const [activeTab, setActiveTab] = useState<SettingsTab>("requirements");
	const isAdmin = user?.role === "Admin" || user?.role === "SuperAdmin";

	return (
		<div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div className="flex items-center gap-6">
					<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
						<SettingsIcon size={32} />
					</div>
					<div className="text-left">
						<h1 className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tighter uppercase">
							Settings
						</h1>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
							{activeTab === "requirements"
								? "Global requirement definitions and templates"
								: "SAS Personnel and administrator account management"}
						</p>
					</div>
				</div>

				{/* Tab Selector */}
				{isAdmin && (
					<div className="flex items-center gap-1.5 p-1.5 bg-gray-100 dark:bg-gray-800/80 rounded-2xl border border-gray-200 dark:border-gray-700/60 self-start sm:self-auto">
						<button
							type="button"
							onClick={() => setActiveTab("requirements")}
							className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
								activeTab === "requirements"
									? "bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm"
									: "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
							}`}
						>
							<ClipboardList size={14} />
							Requirements
						</button>
						<button
							type="button"
							onClick={() => setActiveTab("staff")}
							className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
								activeTab === "staff"
									? "bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 shadow-sm"
									: "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
							}`}
						>
							<ShieldAlert size={14} />
							SAS Staff
						</button>
					</div>
				)}
			</div>

			{activeTab === "requirements" ? (
				<RequirementDefinitionsPanel />
			) : (
				<StaffManagementPanel />
			)}
		</div>
	);
};

export default Settings;
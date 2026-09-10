import React from "react";
import { ClipboardList } from "lucide-react";
import RequirementDefinitionsPanel from "../../components/admin/RequirementDefinitionsPanel";

const Settings: React.FC = () => {
	return (
		<div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			<div className="flex items-center gap-6">
				<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
					<ClipboardList size={32} />
				</div>
				<div className="text-left">
					<h1 className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tighter uppercase">
						Settings
					</h1>
					<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
						Global requirement definitions
					</p>
				</div>
			</div>

			<RequirementDefinitionsPanel />
		</div>
	);
};

export default Settings;
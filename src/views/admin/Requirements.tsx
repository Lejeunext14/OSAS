import React from "react";
import RequirementDefinitionsPanel from "../../components/admin/RequirementDefinitionsPanel";

const AdminRequirements: React.FC = () => {
	return (
		<div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
			<RequirementDefinitionsPanel showAccountLink={false} />
		</div>
	);
};

export default AdminRequirements;

import React from "react";
import { Card } from "flowbite-react";
import { CheckCircle2, ClipboardList, Upload } from "lucide-react";

const requirements = [
	{ name: "Student ID copy", status: "Submitted" },
	{ name: "Enrollment form", status: "Submitted" },
	{ name: "Clearance request form", status: "Pending" },
	{ name: "Organization endorsement", status: "Not required" },
];

const RequirementsChecklist: React.FC = () => {
	return (
		<Card>
			<div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex items-center gap-3">
					<ClipboardList className="h-6 w-6 text-primary-900" />
					<div>
						<h2 className="text-xl font-bold text-gray-900">Requirements Checklist</h2>
						<p className="text-sm text-gray-500">Review required documents before clearance processing.</p>
					</div>
				</div>
				<button
					type="button"
					className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800"
				>
					<Upload className="h-4 w-4" />
					Upload File
				</button>
			</div>

			<div className="space-y-3">
				{requirements.map((item) => (
					<div key={item.name} className="flex items-center justify-between rounded-lg border border-gray-100 p-4">
						<div className="flex items-center gap-3">
							<CheckCircle2 className="h-5 w-5 text-primary-900" />
							<p className="font-medium text-gray-900">{item.name}</p>
						</div>
						<span className="rounded-full bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700 ring-1 ring-gray-200">
							{item.status}
						</span>
					</div>
				))}
			</div>
		</Card>
	);
};

export default RequirementsChecklist;

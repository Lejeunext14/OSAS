import React from "react";
import { Card } from "flowbite-react";
import { ClipboardList, Plus } from "lucide-react";

const requirements = [
	"Membership form",
	"Proof of payment",
	"Student ID copy",
	"Event attendance confirmation",
];

const Requirements: React.FC = () => {
	return (
		<Card>
			<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
				<div className="flex items-center gap-3">
					<ClipboardList className="h-6 w-6 text-primary-900" />
					<div>
						<h2 className="text-xl font-bold text-gray-900">Requirements</h2>
						<p className="text-sm text-gray-500">Set and review the files students must submit.</p>
					</div>
				</div>
				<button
					type="button"
					className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800"
				>
					<Plus className="h-4 w-4" />
					Add Requirement
				</button>
			</div>

			<div className="space-y-3">
				{requirements.map((requirement) => (
					<div key={requirement} className="rounded-lg border border-gray-100 p-4">
						<p className="font-medium text-gray-900">{requirement}</p>
						<p className="text-sm text-gray-500">Required for student compliance review.</p>
					</div>
				))}
			</div>
		</Card>
	);
};

export default Requirements;

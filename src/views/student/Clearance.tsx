import React from "react";
import { Card } from "flowbite-react";
import { CheckCircle2, Clock3, ClipboardCheck } from "lucide-react";

const offices = [
	{ name: "Registrar", status: "Cleared", date: "May 20, 2026" },
	{ name: "Library", status: "Pending", date: "Awaiting review" },
	{ name: "Accounting", status: "Cleared", date: "May 21, 2026" },
	{ name: "Student Affairs", status: "For Review", date: "Submitted May 22, 2026" },
];

const Clearance: React.FC = () => {
	return (
		<div className="space-y-6">
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				<Card>
					<p className="text-3xl font-bold text-primary-900">75%</p>
					<p className="text-sm font-medium text-gray-500">Completion Progress</p>
				</Card>
				<Card>
					<p className="text-3xl font-bold text-green-600">2</p>
					<p className="text-sm font-medium text-gray-500">Cleared Offices</p>
				</Card>
				<Card>
					<p className="text-3xl font-bold text-amber-600">2</p>
					<p className="text-sm font-medium text-gray-500">Pending Items</p>
				</Card>
			</div>

			<Card>
				<div className="mb-5 flex items-center gap-3">
					<ClipboardCheck className="h-6 w-6 text-primary-900" />
					<div>
						<h2 className="text-xl font-bold text-gray-900">Clearance Status</h2>
						<p className="text-sm text-gray-500">Track your clearance approval by office.</p>
					</div>
				</div>
				<div className="space-y-3">
					{offices.map((office) => (
						<div key={office.name} className="flex items-center justify-between rounded-lg border border-gray-100 p-4">
							<div className="flex items-center gap-3">
								{office.status === "Cleared" ? (
									<CheckCircle2 className="h-5 w-5 text-green-600" />
								) : (
									<Clock3 className="h-5 w-5 text-amber-600" />
								)}
								<div>
									<p className="font-semibold text-gray-900">{office.name}</p>
									<p className="text-sm text-gray-500">{office.date}</p>
								</div>
							</div>
							<span className="rounded-full bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700 ring-1 ring-gray-200">
								{office.status}
							</span>
						</div>
					))}
				</div>
			</Card>
		</div>
	);
};

export default Clearance;

import React from "react";
import { Card } from "flowbite-react";
import { AlertCircle, CheckCircle2, ClipboardCheck, Clock3 } from "lucide-react";

const clearanceRecords = [
	{
		id: "CLR-2026-001",
		student: "Alex Burdell",
		accountId: "ST903ABC123",
		office: "Registrar",
		status: "Cleared",
		updated: "May 24, 2026",
	},
	{
		id: "CLR-2026-002",
		student: "Mika Santos",
		accountId: "ST903DEF456",
		office: "Library",
		status: "Pending",
		updated: "May 23, 2026",
	},
	{
		id: "CLR-2026-003",
		student: "Noel Garcia",
		accountId: "ST903GHI789",
		office: "Accounting",
		status: "For Review",
		updated: "May 22, 2026",
	},
];

const statusStyles: Record<string, string> = {
	Cleared: "bg-green-50 text-green-700 ring-green-600/20",
	Pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
	"For Review": "bg-blue-50 text-blue-700 ring-blue-600/20",
};

const ClearanceMonitoring: React.FC = () => {
	return (
		<div className="space-y-6">
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-green-600">946</p>
							<p className="text-sm font-medium text-gray-500">Cleared Students</p>
						</div>
						<CheckCircle2 className="h-8 w-8 text-green-600 opacity-25" />
					</div>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-amber-600">18</p>
							<p className="text-sm font-medium text-gray-500">Pending Clearance</p>
						</div>
						<Clock3 className="h-8 w-8 text-amber-600 opacity-25" />
					</div>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-red-600">3</p>
							<p className="text-sm font-medium text-gray-500">Needs Attention</p>
						</div>
						<AlertCircle className="h-8 w-8 text-red-600 opacity-25" />
					</div>
				</Card>
			</div>

			<Card>
				<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div>
						<h2 className="text-xl font-bold text-gray-900">Clearance Monitoring</h2>
						<p className="text-sm text-gray-500">Track office clearance status across student records.</p>
					</div>
					<button
						type="button"
						className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800"
					>
						<ClipboardCheck className="h-4 w-4" />
						Review Queue
					</button>
				</div>

				<div className="overflow-x-auto rounded-lg border border-gray-100">
					<table className="min-w-full divide-y divide-gray-100 text-left text-sm">
						<thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
							<tr>
								<th className="px-6 py-3 font-semibold">Clearance ID</th>
								<th className="px-6 py-3 font-semibold">Student</th>
								<th className="px-6 py-3 font-semibold">Office</th>
								<th className="px-6 py-3 font-semibold">Status</th>
								<th className="px-6 py-3 font-semibold">Last Updated</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-100 bg-white">
							{clearanceRecords.map((record) => (
								<tr key={record.id} className="hover:bg-gray-50">
									<td className="whitespace-nowrap px-6 py-4 font-mono text-gray-700">{record.id}</td>
									<td className="whitespace-nowrap px-6 py-4">
										<p className="font-medium text-gray-900">{record.student}</p>
										<p className="text-xs text-gray-500">{record.accountId}</p>
									</td>
									<td className="whitespace-nowrap px-6 py-4 text-gray-700">{record.office}</td>
									<td className="whitespace-nowrap px-6 py-4">
										<span
											className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[record.status]}`}
										>
											{record.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-6 py-4 text-gray-700">{record.updated}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Card>
		</div>
	);
};

export default ClearanceMonitoring;

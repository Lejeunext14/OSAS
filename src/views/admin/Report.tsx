import React from "react";
import { Card } from "flowbite-react";
import { Download, FileBarChart, FileText, TrendingUp } from "lucide-react";

const reports = [
	{
		name: "Student Clearance Summary",
		owner: "Registrar",
		period: "May 2026",
		status: "Ready",
	},
	{
		name: "Organization Activity Report",
		owner: "Student Affairs",
		period: "Q2 2026",
		status: "Draft",
	},
	{
		name: "Account Status Audit",
		owner: "OIT Student Life",
		period: "May 2026",
		status: "Ready",
	},
];

const statusStyles: Record<string, string> = {
	Ready: "bg-green-50 text-green-700 ring-green-600/20",
	Draft: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

const Report: React.FC = () => {
	return (
		<div className="space-y-6">
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-primary-900">12</p>
							<p className="text-sm font-medium text-gray-500">Generated Reports</p>
						</div>
						<FileText className="h-8 w-8 text-primary-900 opacity-25" />
					</div>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-green-600">8</p>
							<p className="text-sm font-medium text-gray-500">Ready to Export</p>
						</div>
						<Download className="h-8 w-8 text-green-600 opacity-25" />
					</div>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-amber-600">4</p>
							<p className="text-sm font-medium text-gray-500">Draft Reports</p>
						</div>
						<FileBarChart className="h-8 w-8 text-amber-600 opacity-25" />
					</div>
				</Card>
			</div>

			<Card>
				<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div>
						<h2 className="text-xl font-bold text-gray-900">Reports</h2>
						<p className="text-sm text-gray-500">Prepare, review, and export campus operations reports.</p>
					</div>
					<button
						type="button"
						className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800"
					>
						<TrendingUp className="h-4 w-4" />
						Generate Report
					</button>
				</div>

				<div className="overflow-x-auto rounded-lg border border-gray-100">
					<table className="min-w-full divide-y divide-gray-100 text-left text-sm">
						<thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
							<tr>
								<th className="px-6 py-3 font-semibold">Report Name</th>
								<th className="px-6 py-3 font-semibold">Owner</th>
								<th className="px-6 py-3 font-semibold">Period</th>
								<th className="px-6 py-3 font-semibold">Status</th>
								<th className="px-6 py-3 font-semibold">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-100 bg-white">
							{reports.map((report) => (
								<tr key={report.name} className="hover:bg-gray-50">
									<td className="whitespace-nowrap px-6 py-4 font-medium text-gray-900">
										{report.name}
									</td>
									<td className="whitespace-nowrap px-6 py-4 text-gray-700">{report.owner}</td>
									<td className="whitespace-nowrap px-6 py-4 text-gray-700">{report.period}</td>
									<td className="whitespace-nowrap px-6 py-4">
										<span
											className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[report.status]}`}
										>
											{report.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-6 py-4">
										<button
											type="button"
											className="inline-flex items-center gap-1 font-medium text-primary-700 hover:text-primary-900"
										>
											<Download className="h-4 w-4" />
											Export
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Card>
		</div>
	);
};

export default Report;

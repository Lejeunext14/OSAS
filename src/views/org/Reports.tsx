import React from "react";
import { Card } from "flowbite-react";
import { Download, FileBarChart } from "lucide-react";

const reports = [
	"Missing requirements report",
	"Student compliance report",
	"Submission history",
	"Organization member list",
];

const Reports: React.FC = () => {
	return (
		<Card>
			<div className="mb-5 flex items-center gap-3">
				<FileBarChart className="h-6 w-6 text-primary-900" />
				<div>
					<h2 className="text-xl font-bold text-gray-900">Reports</h2>
					<p className="text-sm text-gray-500">Generate reports for your organization records.</p>
				</div>
			</div>

			<div className="divide-y divide-gray-100">
				{reports.map((report) => (
					<div key={report} className="flex items-center justify-between py-4">
						<p className="font-medium text-gray-900">{report}</p>
						<button
							type="button"
							className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
						>
							<Download className="h-4 w-4" />
							Export
						</button>
					</div>
				))}
			</div>
		</Card>
	);
};

export default Reports;

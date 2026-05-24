import React from "react";
import { Card } from "flowbite-react";
import { FileUp, Send, Upload } from "lucide-react";

const submissions = [
	{ file: "Member list - May 2026.csv", destination: "SAS", status: "Submitted" },
	{ file: "Officer roster.pdf", destination: "Admin", status: "Received" },
	{ file: "Clearance endorsement.xlsx", destination: "SAS", status: "Draft" },
];

const UploadsSubmissions: React.FC = () => {
	return (
		<div className="space-y-6">
			<Card>
				<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div className="flex items-center gap-3">
						<Upload className="h-6 w-6 text-primary-900" />
						<div>
							<h2 className="text-xl font-bold text-gray-900">Uploads & Submissions</h2>
							<p className="text-sm text-gray-500">Upload organization data and send it to Admin or SAS.</p>
						</div>
					</div>
					<button
						type="button"
						className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800"
					>
						<FileUp className="h-4 w-4" />
						Upload Data
					</button>
				</div>
			</Card>

			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				{submissions.map((submission) => (
					<Card key={submission.file}>
						<Send className="mb-3 h-5 w-5 text-primary-900" />
						<p className="font-semibold text-gray-900">{submission.file}</p>
						<p className="text-sm text-gray-500">To: {submission.destination}</p>
						<span className="mt-3 inline-flex rounded-full bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700 ring-1 ring-gray-200">
							{submission.status}
						</span>
					</Card>
				))}
			</div>
		</div>
	);
};

export default UploadsSubmissions;

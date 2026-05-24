import React from "react";
import { Card } from "flowbite-react";
import { Search, Users } from "lucide-react";

const students = [
	{ name: "Alex Burdell", accountId: "ST903ABC123", requirementStatus: "Complete" },
	{ name: "Mika Santos", accountId: "ST903DEF456", requirementStatus: "Missing Requirements" },
	{ name: "Noel Garcia", accountId: "ST903GHI789", requirementStatus: "For Review" },
];

const Students: React.FC = () => {
	return (
		<div className="space-y-6">
			<Card>
				<div className="flex items-center gap-3">
					<Users className="h-6 w-6 text-primary-900" />
					<div>
						<h2 className="text-xl font-bold text-gray-900">Students</h2>
						<p className="text-sm text-gray-500">Manage students listed under your organization.</p>
					</div>
				</div>
			</Card>

			<div className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm">
				<div className="flex flex-col gap-3 border-b border-gray-100 px-6 py-4 md:flex-row md:items-center md:justify-between">
					<p className="font-semibold text-gray-900">Student Requirement Status</p>
					<div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-500">
						<Search className="h-4 w-4" />
						Search students
					</div>
				</div>
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-100 text-left text-sm">
						<thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
							<tr>
								<th className="px-6 py-3 font-semibold">Student</th>
								<th className="px-6 py-3 font-semibold">Account ID</th>
								<th className="px-6 py-3 font-semibold">Requirement Status</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-100">
							{students.map((student) => (
								<tr key={student.accountId} className="hover:bg-gray-50">
									<td className="whitespace-nowrap px-6 py-4 font-medium text-gray-900">{student.name}</td>
									<td className="whitespace-nowrap px-6 py-4 font-mono text-gray-700">{student.accountId}</td>
									<td className="whitespace-nowrap px-6 py-4 text-gray-700">{student.requirementStatus}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	);
};

export default Students;

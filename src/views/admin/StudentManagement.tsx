import React, { useMemo, useState } from "react";
import { Card, Checkbox, TextInput } from "flowbite-react";
import { Edit, Filter, Search, UserPlus } from "lucide-react";
import { USER_REGISTRY } from "../../services/mockRegistry";

const statusClass: Record<string, string> = {
	Active: "bg-green-50 text-green-700 ring-green-600/20",
	Suspended: "bg-red-50 text-red-700 ring-red-600/20",
	Pending: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

const StudentManagement: React.FC = () => {
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedStatuses, setSelectedStatuses] = useState<string[]>([
		"Active",
		"Suspended",
		"Pending",
	]);

	const students = useMemo(() => {
		const normalizedSearch = searchTerm.toLowerCase();

		return USER_REGISTRY.filter((user) => {
			if (user.role !== "Student") return false;

			const fullName = `${user.profile.firstName ?? ""} ${user.profile.lastName ?? ""}`.toLowerCase();
			const matchesSearch =
				fullName.includes(normalizedSearch) ||
				user.accountId.toLowerCase().includes(normalizedSearch) ||
				(user.profile.GTID ?? "").toLowerCase().includes(normalizedSearch);
			const matchesStatus = selectedStatuses.includes(user.profile.status || "");

			return matchesSearch && matchesStatus;
		});
	}, [searchTerm, selectedStatuses]);

	const toggleStatus = (status: string) => {
		setSelectedStatuses((current) =>
			current.includes(status)
				? current.filter((selected) => selected !== status)
				: [...current, status],
		);
	};

	return (
		<div className="space-y-6">
			<Card>
				<div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
					<div>
						<h2 className="text-xl font-bold text-gray-900">Student Management</h2>
						<p className="text-sm text-gray-500">Search and review student account records.</p>
					</div>
					<button
						type="button"
						className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800"
					>
						<UserPlus className="h-4 w-4" />
						Add Student
					</button>
				</div>

				<div className="mt-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
					<div className="w-full xl:max-w-md">
						<TextInput
							icon={Search}
							placeholder="Search name, Account ID, or GTID"
							value={searchTerm}
							onChange={(event) => setSearchTerm(event.target.value)}
						/>
					</div>
					<div className="flex flex-wrap items-center gap-3 text-sm">
						<div className="flex items-center gap-2 font-medium text-gray-600">
							<Filter className="h-4 w-4" />
							Status
						</div>
						{["Active", "Suspended", "Pending"].map((status) => (
							<label key={status} className="flex items-center gap-2 text-gray-700">
								<Checkbox
									checked={selectedStatuses.includes(status)}
									onChange={() => toggleStatus(status)}
								/>
								{status}
							</label>
						))}
					</div>
				</div>
			</Card>

			<div className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm">
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-100 text-left text-sm">
						<thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
							<tr>
								<th className="px-6 py-3 font-semibold">Student Name</th>
								<th className="px-6 py-3 font-semibold">Account ID</th>
								<th className="px-6 py-3 font-semibold">GTID</th>
								<th className="px-6 py-3 font-semibold">Status</th>
								<th className="px-6 py-3 font-semibold">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-100 bg-white">
							{students.map((student) => (
								<tr key={student.id} className="hover:bg-gray-50">
									<td className="whitespace-nowrap px-6 py-4 font-medium text-gray-900">
										{student.profile.firstName} {student.profile.lastName}
									</td>
									<td className="whitespace-nowrap px-6 py-4 font-mono text-gray-700">
										{student.accountId}
									</td>
									<td className="whitespace-nowrap px-6 py-4 text-gray-700">{student.profile.GTID}</td>
									<td className="whitespace-nowrap px-6 py-4">
										<span
											className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
												statusClass[student.profile.status || ""] || "bg-gray-50 text-gray-700 ring-gray-600/20"
											}`}
										>
											{student.profile.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-6 py-4">
										<button
											type="button"
											className="inline-flex items-center gap-1 font-medium text-primary-700 hover:text-primary-900"
										>
											<Edit className="h-4 w-4" />
											Edit
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	);
};

export default StudentManagement;

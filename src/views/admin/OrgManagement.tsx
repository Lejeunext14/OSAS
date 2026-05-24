import React from "react";
import { Card } from "flowbite-react";
import { Building2, CalendarCheck, Settings, Users } from "lucide-react";
import { USER_REGISTRY } from "../../services/mockRegistry";

const OrgManagement: React.FC = () => {
	const orgs = USER_REGISTRY.filter((user) => user.role === "Organization");

	return (
		<div className="space-y-6">
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-primary-900">{orgs.length}</p>
							<p className="text-sm font-medium text-gray-500">Registered Organizations</p>
						</div>
						<Building2 className="h-8 w-8 text-primary-900 opacity-25" />
					</div>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-green-600">38</p>
							<p className="text-sm font-medium text-gray-500">Active Programs</p>
						</div>
						<CalendarCheck className="h-8 w-8 text-green-600 opacity-25" />
					</div>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-amber-600">7</p>
							<p className="text-sm font-medium text-gray-500">Pending Reviews</p>
						</div>
						<Users className="h-8 w-8 text-amber-600 opacity-25" />
					</div>
				</Card>
			</div>

			<div className="overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm">
				<div className="border-b border-gray-100 px-6 py-4">
					<h2 className="text-xl font-bold text-gray-900">Organization Management</h2>
					<p className="text-sm text-gray-500">Manage organization accounts, categories, and status.</p>
				</div>
				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-100 text-left text-sm">
						<thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
							<tr>
								<th className="px-6 py-3 font-semibold">Organization Name</th>
								<th className="px-6 py-3 font-semibold">Account ID</th>
								<th className="px-6 py-3 font-semibold">Category</th>
								<th className="px-6 py-3 font-semibold">Status</th>
								<th className="px-6 py-3 font-semibold">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-100 bg-white">
							{orgs.map((org) => (
								<tr key={org.id} className="hover:bg-gray-50">
									<td className="whitespace-nowrap px-6 py-4 font-medium text-gray-900">
										{org.profile.orgName}
									</td>
									<td className="whitespace-nowrap px-6 py-4 font-mono text-gray-700">
										{org.accountId}
									</td>
									<td className="whitespace-nowrap px-6 py-4 text-gray-700">{org.profile.category}</td>
									<td className="whitespace-nowrap px-6 py-4">
										<span className="inline-flex rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700 ring-1 ring-green-600/20 ring-inset">
											{org.profile.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-6 py-4">
										<button
											type="button"
											className="inline-flex items-center gap-1 font-medium text-primary-700 hover:text-primary-900"
										>
											<Settings className="h-4 w-4" />
											Manage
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

export default OrgManagement;

import React from "react";
import { Card } from "flowbite-react";
import { BadgeCheck, Clock3, FileText, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const OrgDashboard: React.FC = () => {
	const { user } = useAuth();
	const profile = user?.profile;

	return (
		<div className="space-y-6">
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
				<Card>
					<p className="text-3xl font-bold text-primary-900">{profile?.orgName || "—"}</p>
					<p className="text-sm font-medium text-gray-500">Organization</p>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-primary-900">128</p>
							<p className="text-sm font-medium text-gray-500">Students</p>
						</div>
						<Users className="h-8 w-8 text-primary-900 opacity-25" />
					</div>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-amber-600">24</p>
							<p className="text-sm font-medium text-gray-500">Pending Requirements</p>
						</div>
						<Clock3 className="h-8 w-8 text-amber-600 opacity-25" />
					</div>
				</Card>
				<Card>
					<div className="flex items-center justify-between">
						<div>
							<p className="text-3xl font-bold text-green-600">12</p>
							<p className="text-sm font-medium text-gray-500">Submitted Files</p>
						</div>
						<FileText className="h-8 w-8 text-green-600 opacity-25" />
					</div>
				</Card>
			</div>

			<Card>
				<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
					<div>
						<h2 className="text-xl font-bold text-gray-900">Organization Workspace</h2>
						<p className="text-sm text-gray-500">
							Monitor student compliance, upload organization files, and track SAS/Admin review.
						</p>
					</div>
					<span className="inline-flex w-fit items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700 ring-1 ring-green-600/20">
						<BadgeCheck className="h-4 w-4" />
						{profile?.status || "Active"}
					</span>
				</div>
			</Card>
		</div>
	);
};

export default OrgDashboard;

import React from "react";
import { Card } from "flowbite-react";
import {
	AlertTriangle,
	Building2,
	CheckCircle2,
	ClipboardCheck,
	Clock3,
	FileText,
	Users,
} from "lucide-react";

const activity = [
	{
		title: "Clearance queue reviewed",
		detail: "24 student clearances were checked by registrar staff.",
		time: "Today, 9:30 AM",
	},
	{
		title: "Organization records updated",
		detail: "OMSC Agora submitted updated officer information.",
		time: "Today, 8:45 AM",
	},
	{
		title: "Monthly report prepared",
		detail: "Student activity and clearance status report is ready.",
		time: "Yesterday, 4:10 PM",
	},
];

const AdminOverview: React.FC = () => {
	const stats = [
		{ title: "Total Students", value: "1,284", icon: Users, color: "text-primary-900" },
		{ title: "Active Organizations", value: "42", icon: Building2, color: "text-primary-900" },
		{ title: "Pending Clearances", value: "18", icon: ClipboardCheck, color: "text-amber-600" },
		{ title: "Open Reports", value: "6", icon: FileText, color: "text-green-600" },
	];

	return (
		<div className="space-y-6">
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
				{stats.map((stat) => (
					<Card key={stat.title} className="hover:shadow-md transition-shadow">
						<div className="flex items-center justify-between gap-4">
							<div>
								<p className={`text-3xl font-bold ${stat.color}`}>{stat.value}</p>
								<p className="text-sm font-medium text-gray-500">{stat.title}</p>
							</div>
							<stat.icon className={`h-8 w-8 ${stat.color} opacity-25`} />
						</div>
					</Card>
				))}
			</div>

			<div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
				<Card className="xl:col-span-2">
					<div className="mb-5 flex items-center justify-between">
						<div>
							<h2 className="text-xl font-bold text-gray-900">Admin Operations</h2>
							<p className="text-sm text-gray-500">Live summary of campus sync tasks</p>
						</div>
						<span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
							Operational
						</span>
					</div>

					<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
						<div className="rounded-lg border border-gray-100 bg-gray-50 p-4">
							<CheckCircle2 className="mb-3 h-6 w-6 text-green-600" />
							<p className="text-2xl font-bold text-gray-900">91%</p>
							<p className="text-sm text-gray-500">Clearance completion</p>
						</div>
						<div className="rounded-lg border border-gray-100 bg-gray-50 p-4">
							<Clock3 className="mb-3 h-6 w-6 text-amber-600" />
							<p className="text-2xl font-bold text-gray-900">2.4 hrs</p>
							<p className="text-sm text-gray-500">Average review time</p>
						</div>
						<div className="rounded-lg border border-gray-100 bg-gray-50 p-4">
							<AlertTriangle className="mb-3 h-6 w-6 text-red-600" />
							<p className="text-2xl font-bold text-gray-900">3</p>
							<p className="text-sm text-gray-500">Records needing attention</p>
						</div>
					</div>
				</Card>

				<Card>
					<h2 className="mb-4 text-xl font-bold text-gray-900">Recent Activity</h2>
					<div className="space-y-4">
						{activity.map((item) => (
							<div key={item.title} className="border-l-2 border-primary-200 pl-4">
								<p className="font-semibold text-gray-900">{item.title}</p>
								<p className="text-sm text-gray-500">{item.detail}</p>
								<p className="mt-1 text-xs font-medium text-primary-900">{item.time}</p>
							</div>
						))}
					</div>
				</Card>
			</div>
		</div>
	);
};

export default AdminOverview;

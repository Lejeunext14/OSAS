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
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Status Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Total Cleared</p>
							<p className="text-5xl font-black text-green-600 tracking-tighter">946</p>
						</div>
						<div className="p-4 rounded-2xl bg-green-50 group-hover:scale-110 transition-transform">
							<CheckCircle2 className="h-7 w-7 text-green-600" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">In Pipeline</p>
							<p className="text-5xl font-black text-amber-600 tracking-tighter">18</p>
						</div>
						<div className="p-4 rounded-2xl bg-amber-50 group-hover:scale-110 transition-transform">
							<Clock3 className="h-7 w-7 text-amber-600" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Urgent Attention</p>
							<p className="text-5xl font-black text-red-600 tracking-tighter">3</p>
						</div>
						<div className="p-4 rounded-2xl bg-red-50 group-hover:scale-110 transition-transform">
							<AlertCircle className="h-7 w-7 text-red-600" />
						</div>
					</div>
				</Card>
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0">
				<div className="border-b border-gray-50 px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
					<div>
						<h2 className="text-2xl font-black text-gray-900 tracking-tight uppercase">Clearance Tracker</h2>
						<p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Real-time registrar check status</p>
					</div>
					<button
						type="button"
						className="px-8 py-4 rounded-2xl bg-primary-900 text-[10px] font-black uppercase tracking-widest text-white hover:bg-black transition-colors shadow-lg shadow-primary-900/10 inline-flex items-center gap-3"
					>
						<ClipboardCheck className="h-5 w-5" />
						Process Queue
					</button>
				</div>

				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 text-left">
						<thead>
							<tr className="bg-gray-50/50">
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Reference</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Resident</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Department</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Stage</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Timestamp</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 bg-white">
							{clearanceRecords.map((record) => (
								<tr key={record.id} className="group hover:bg-primary-50/30 transition-colors">
									<td className="whitespace-nowrap px-10 py-6">
										<span className="text-xs font-bold text-gray-400 font-mono tracking-tighter">
											#{record.id}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<div>
											<p className="text-base font-black text-gray-900 uppercase tracking-tight">
												{record.student}
											</p>
											<p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
												{record.accountId}
											</p>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-sm font-bold text-gray-700 tracking-tight uppercase">
										{record.office}
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span
											className={`inline-flex rounded-2xl px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${statusStyles[record.status]}`}
										>
											{record.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-xs font-bold text-gray-400 uppercase tracking-widest">
										{record.updated}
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

export default ClearanceMonitoring;

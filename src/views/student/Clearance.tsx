import React from "react";
import { Card } from "flowbite-react";
import { CheckCircle2, Clock3, ClipboardCheck, BadgeCheck } from "lucide-react";

const offices = [
	{ name: "Registrar", status: "Cleared", date: "May 20, 2026" },
	{ name: "Library", status: "Pending", date: "Awaiting review" },
	{ name: "Accounting", status: "Cleared", date: "May 21, 2026" },
	{ name: "Student Affairs", status: "For Review", date: "Submitted May 22, 2026" },
];

const Clearance: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Progress Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Overall Progress</p>
							<p className="text-5xl font-black text-primary-900 dark:text-primary-400 tracking-tighter">75%</p>
						</div>
						<div className="p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 group-hover:scale-110 transition-transform">
							<CheckCircle2 className="h-7 w-7 text-primary-900 dark:text-primary-400" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Cleared Offices</p>
							<p className="text-5xl font-black text-green-600 dark:text-green-500 tracking-tighter">2</p>
						</div>
						<div className="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 group-hover:scale-110 transition-transform">
							<BadgeCheck className="h-7 w-7 text-green-600 dark:text-green-500" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Pending Items</p>
							<p className="text-5xl font-black text-amber-600 dark:text-amber-500 tracking-tighter">2</p>
						</div>
						<div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 group-hover:scale-110 transition-transform">
							<Clock3 className="h-7 w-7 text-amber-600 dark:text-amber-500" />
						</div>
					</div>
				</Card>
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8">
					<div className="flex items-center gap-4">
						<div className="p-3 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
							<ClipboardCheck size={24} />
						</div>
						<div>
							<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Clearance Status</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Multi-office approval pipeline</p>
						</div>
					</div>
				</div>

				<div className="p-4 sm:p-10 space-y-4">
					{offices.map((office) => (
						<div 
							key={office.name} 
							className="flex flex-col sm:flex-row sm:items-center justify-between rounded-3xl border border-gray-50 dark:border-gray-800 bg-white dark:bg-gray-900/50 p-6 hover:border-primary-100 dark:hover:border-primary-800 hover:shadow-sm transition-all duration-300 group"
						>
							<div className="flex items-center gap-6">
								<div className={`p-4 rounded-2xl transition-all duration-300 ${
									office.status === "Cleared" 
										? "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-500 group-hover:bg-green-600 dark:group-hover:bg-green-500 group-hover:text-white" 
										: "bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-500 group-hover:bg-amber-50 dark:group-hover:bg-amber-900/20 group-hover:text-amber-600 dark:group-hover:text-amber-500"
								}`}>
									{office.status === "Cleared" ? (
										<CheckCircle2 className="h-6 w-6" />
									) : (
										<Clock3 className="h-6 w-6" />
									)}
								</div>
								<div>
									<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{office.name}</p>
									<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-0.5">{office.date}</p>
								</div>
							</div>
							
							<div className="mt-4 sm:mt-0">
								<span className={`inline-flex rounded-2xl px-6 py-2 text-[10px] font-black uppercase tracking-[0.2em] ring-1 ring-inset ${
									office.status === "Cleared"
										? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 ring-green-600/10 dark:ring-green-500/20"
										: office.status === "Pending"
											? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 ring-amber-600/10 dark:ring-amber-500/20"
											: "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 ring-blue-600/10 dark:ring-blue-500/20"
								}`}>
									{office.status}
								</span>
							</div>
						</div>
					))}
				</div>
			</Card>
		</div>
	);
};

export default Clearance;

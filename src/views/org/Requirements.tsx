import React from "react";
import { Card } from "flowbite-react";
import { ClipboardList, Plus } from "lucide-react";

const requirements = [
	"Membership form",
	"Proof of payment",
	"Student ID copy",
	"Event attendance confirmation",
];

const Requirements: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			<Card className="border-none shadow-sm overflow-hidden relative p-8">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] pointer-events-none">
					<ClipboardList size={160} />
				</div>

				<div className="relative z-10 flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-6">
						<div className="p-4 rounded-2xl bg-primary-900/5 text-primary-900">
							<ClipboardList size={32} />
						</div>
						<div>
							<h2 className="text-3xl font-black text-gray-900 tracking-tight uppercase">Requirements</h2>
							<p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Configure student compliance mandatory files</p>
						</div>
					</div>
					
					<div className="relative group">
						<div className="absolute -inset-0.5 bg-gradient-to-r from-primary-600 to-primary-900 rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-300"></div>
						<button
							type="button"
							className="relative w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black"
						>
							<Plus className="h-5 w-5" />
							Add New Requirement
						</button>
					</div>
				</div>

				<div className="mt-12 space-y-4 relative z-10">
					{requirements.map((requirement) => (
						<div 
							key={requirement} 
							className="flex flex-col sm:flex-row sm:items-center justify-between rounded-3xl border border-gray-50 bg-gray-50/30 p-8 hover:border-primary-100 hover:bg-white hover:shadow-sm transition-all duration-300 group"
						>
							<div className="flex items-center gap-8">
								<div className="p-4 rounded-2xl bg-white border border-gray-100 text-primary-900 group-hover:bg-primary-900 group-hover:text-white transition-colors duration-300 shadow-sm">
									<div className="h-3 w-3 rounded-full bg-current" />
								</div>
								<div>
									<p className="text-xl font-black text-gray-900 uppercase tracking-tight">{requirement}</p>
									<p className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-1">Required for student compliance review</p>
								</div>
							</div>
							<div className="mt-6 sm:mt-0 flex gap-3">
								<button className="px-5 py-2.5 rounded-xl bg-white border border-gray-100 text-[10px] font-black uppercase tracking-widest text-gray-400 hover:text-gray-900 hover:border-gray-200 transition-colors">
									Edit
								</button>
								<button className="px-5 py-2.5 rounded-xl bg-white border border-gray-100 text-[10px] font-black uppercase tracking-widest text-red-400 hover:text-red-600 hover:border-red-100 transition-colors">
									Delete
								</button>
							</div>
						</div>
					))}
				</div>
			</Card>
		</div>
	);
};

export default Requirements;

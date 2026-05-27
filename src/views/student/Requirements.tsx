import React from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "flowbite-react";
import { 
    CheckCircle2, 
    Clock3, 
    ClipboardCheck, 
    BadgeCheck, 
    LayoutDashboard,
    AlertCircle,
    FileCheck,
    History
} from "lucide-react";

const officeStatus = [
	{ name: "Registrar", status: "Completed", date: "May 20, 2026", desc: "Academic record verification" },
	{ name: "Library Slip", status: "Pending", date: "Awaiting review", desc: "Accountability and dues" },
	{ name: "LSC", status: "Completed", date: "May 21, 2026", desc: "Payment audit" },
	{ name: "Clubs", status: "Pending", date: "Requirements incomplete", desc: "Compliance check" },
];

const documentRequirements = [
	{ name: "Student ID copy", status: "Submitted", date: "May 20, 2026", type: "Digital ID" },
	{ name: "Enrollment form", status: "Submitted", date: "May 21, 2026", type: "Document" },
	{ name: "Requirements request form", status: "Pending", date: "Required", type: "Form Entry" },
	{ name: "Organization endorsement", status: "Not required", date: "Auto-waived", type: "Exemption" },
];

const StudentRequirements: React.FC = () => {
	const navigate = useNavigate();

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-7xl mx-auto pb-20">
			{/* Action Header Card */}
			<Card className="border-none shadow-sm overflow-hidden relative p-8 bg-white dark:bg-gray-900">
				<div className="absolute top-0 right-0 p-12 opacity-[0.03] dark:opacity-[0.05] pointer-events-none text-gray-900 dark:text-white">
					<ClipboardCheck size={160} />
				</div>
				
				<div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between text-left">
					<div className="space-y-2">
						<div className="flex items-center gap-4 mb-4">
							<div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 shadow-sm">
								<ClipboardCheck size={32} />
							</div>
							<div>
								<h2 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">My Requirements</h2>
								<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Unified Checklist & Status</p>
							</div>
						</div>
					</div>
					
					<button 
						onClick={() => navigate('/student')}
						className="flex items-center gap-3 px-8 py-4 rounded-2xl bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-lg shadow-gray-900/10 active:scale-95"
					>
						<LayoutDashboard size={14} />
						Return to Overview
					</button>
				</div>
			</Card>

			{/* Progress Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3 text-left">
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-6 bg-white dark:bg-gray-900 relative overflow-hidden">
					<div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 rounded-full bg-primary-50 dark:bg-primary-900/10 opacity-50 group-hover:scale-110 transition-transform duration-500" />
					<div className="relative z-10 flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Overall Progress</p>
							<p className="text-5xl font-black text-primary-900 dark:text-primary-400 tracking-tighter">50%</p>
						</div>
						<div className="p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 shadow-sm">
							<CheckCircle2 size={28} />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-6 bg-white dark:bg-gray-900 relative overflow-hidden">
					<div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 rounded-full bg-green-50 dark:bg-green-900/10 opacity-50 group-hover:scale-110 transition-transform duration-500" />
					<div className="relative z-10 flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Completed</p>
							<p className="text-5xl font-black text-green-600 dark:text-green-500 tracking-tighter">4</p>
						</div>
						<div className="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-500 shadow-sm">
							<BadgeCheck size={28} />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-6 bg-white dark:bg-gray-900 relative overflow-hidden">
					<div className="absolute top-0 right-0 -mr-4 -mt-4 w-24 h-24 rounded-full bg-red-50 dark:bg-red-900/10 opacity-50 group-hover:scale-110 transition-transform duration-500" />
					<div className="relative z-10 flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Pending</p>
							<p className="text-5xl font-black text-red-600 dark:text-red-500 tracking-tighter">3</p>
						</div>
						<div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-500 shadow-sm">
							<Clock3 size={28} />
						</div>
					</div>
				</Card>
			</div>

			<div className="grid grid-cols-1 xl:grid-cols-2 gap-10">
				{/* Office Status Section */}
				<div className="space-y-6">
					<h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-2 text-left flex items-center gap-2">
                        <BadgeCheck size={14} />
                        Office Verification
                    </h3>
					<div className="space-y-4">
						{officeStatus.map((office) => (
							<Card 
								key={office.name} 
								className="border-none shadow-sm group hover:shadow-md transition-all p-6 bg-white dark:bg-gray-900 text-left"
							>
								<div className="flex items-center justify-between gap-4">
									<div className="flex items-center gap-6">
										<div className={`h-12 w-12 rounded-xl flex items-center justify-center transition-all duration-300 shadow-sm ${
											office.status === "Completed" 
												? "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 group-hover:bg-green-600 dark:group-hover:bg-green-500 group-hover:text-white" 
												: "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-500 group-hover:bg-red-600 dark:group-hover:bg-red-500 group-hover:text-white"
										}`}>
											{office.status === "Completed" ? (
												<CheckCircle2 size={20} />
											) : (
												<Clock3 size={20} />
											)}
										</div>
										<div>
											<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-0.5">{office.name}</p>
											<p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{office.desc}</p>
										</div>
									</div>
									<span className={`inline-flex rounded-xl px-4 py-1.5 text-[9px] font-black uppercase tracking-widest ring-1 ring-inset ${
										office.status === "Completed"
											? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 ring-green-600/10 dark:ring-green-500/20"
											: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 ring-red-600/10 dark:ring-red-500/20"
									}`}>
										{office.status}
									</span>
								</div>
							</Card>
						))}
					</div>
				</div>

				{/* Document Requirements Section */}
				<div className="space-y-6">
					<h3 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-2 text-left flex items-center gap-2">
                        <FileCheck size={14} />
                        Document Fulfillment
                    </h3>
					<div className="space-y-4">
						{documentRequirements.map((item) => (
							<Card
								key={item.name}
								className="border-none shadow-sm group hover:shadow-md transition-all p-6 bg-white dark:bg-gray-900 text-left"
							>
								<div className="flex items-center justify-between gap-4">
									<div className="flex items-center gap-6">
										<div className={`h-12 w-12 rounded-xl flex items-center justify-center border border-gray-100 dark:border-gray-800 transition-all duration-300 shadow-sm ${
											item.status === "Submitted" ? "text-green-600 dark:text-green-500 bg-white dark:bg-gray-800" : "text-gray-400 bg-gray-50 dark:bg-gray-900"
										}`}>
											{item.status === "Submitted" ? <FileCheck size={20} /> : <AlertCircle size={20} />}
										</div>
										<div>
											<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight mb-0.5">{item.name}</p>
											<p className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">{item.type}</p>
										</div>
									</div>
									<span className={`inline-flex rounded-xl px-4 py-1.5 text-[9px] font-black uppercase tracking-widest ring-1 ring-inset ${
										item.status === "Submitted"
											? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 ring-green-600/10 dark:ring-green-500/20"
											: item.status === "Pending"
												? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 ring-amber-600/10 dark:ring-amber-500/20"
												: "bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 ring-gray-200 dark:ring-gray-700"
									}`}>
										{item.status}
									</span>
								</div>
							</Card>
						))}
					</div>
				</div>
			</div>

			{/* System Notice */}
			<div className="flex items-center gap-6 p-10 rounded-[3rem] bg-gray-50/50 dark:bg-gray-800/30 border border-gray-100 dark:border-gray-800 text-left">
				<div className="h-14 w-14 rounded-2xl bg-white dark:bg-gray-900 flex items-center justify-center text-gray-400 shrink-0 shadow-sm border border-gray-100 dark:border-gray-800">
					<History size={24} />
				</div>
				<div>
					<p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Record Update Policy</p>
					<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1 max-w-2xl leading-relaxed">
						All requirements data is updated from school servers. Updates may take up to 24 hours to reflect on your dashboard. Documents are stored in the school record for 4 academic years.
					</p>
				</div>
			</div>
		</div>
	);
};

export default StudentRequirements;

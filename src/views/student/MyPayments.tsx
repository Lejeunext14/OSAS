import React from "react";
import { Card } from "flowbite-react";
import { CreditCard, FileText, Receipt } from "lucide-react";

const payments = [
	{ label: "Clearance processing", amount: "PHP 150.00", status: "Paid" },
	{ label: "Organization membership", amount: "PHP 75.00", status: "Pending" },
	{ label: "Document request", amount: "PHP 50.00", status: "Paid" },
];

const MyPayments: React.FC = () => {
	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Financial Stats */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Total Assessed</p>
							<p className="text-4xl font-black text-primary-900 dark:text-primary-400 tracking-tighter">PHP 275.00</p>
						</div>
						<div className="p-4 rounded-2xl bg-primary-50 dark:bg-primary-900/20 group-hover:scale-110 transition-transform">
							<CreditCard className="h-7 w-7 text-primary-900 dark:text-primary-400" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Settled Payments</p>
							<p className="text-4xl font-black text-green-600 dark:text-green-500 tracking-tighter">PHP 200.00</p>
						</div>
						<div className="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 group-hover:scale-110 transition-transform">
							<Receipt className="h-7 w-7 text-green-600 dark:text-green-500" />
						</div>
					</div>
				</Card>
				<Card className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900">
					<div className="flex items-center justify-between">
						<div>
							<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">Pending Balance</p>
							<p className="text-4xl font-black text-amber-600 dark:text-amber-500 tracking-tighter">PHP 75.00</p>
						</div>
						<div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-900/20 group-hover:scale-110 transition-transform">
							<FileText className="h-7 w-7 text-amber-600 dark:text-amber-500" />
						</div>
					</div>
				</Card>
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
					<div>
						<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">Payment Ledger</h2>
						<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">Institutional and organization fee tracking</p>
					</div>
					<button className="px-6 py-3 rounded-2xl bg-primary-900 dark:bg-primary-800 text-[10px] font-black uppercase tracking-widest text-white hover:bg-black dark:hover:bg-primary-700 transition-colors shadow-lg shadow-primary-900/10">
						Settle Balance
					</button>
				</div>

				<div className="p-4 sm:p-10 space-y-4">
					{payments.map((payment) => (
						<div 
							key={payment.label} 
							className="flex flex-col sm:flex-row sm:items-center justify-between rounded-3xl border border-gray-50 dark:border-gray-800 bg-white dark:bg-gray-900/50 p-8 hover:border-primary-100 dark:hover:border-primary-800 hover:shadow-sm transition-all duration-300 group"
						>
							<div className="flex items-center gap-8">
								<div className="h-16 w-16 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all duration-500 shadow-inner">
									<Receipt size={24} />
								</div>
								<div>
									<p className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">{payment.label}</p>
									<p className="text-base font-bold text-primary-900 dark:text-primary-400 tracking-tight mt-1">{payment.amount}</p>
								</div>
							</div>
							
							<div className="mt-6 sm:mt-0 flex items-center gap-4">
								<span className={`inline-flex rounded-2xl px-6 py-2 text-[10px] font-black uppercase tracking-[0.2em] ring-1 ring-inset ${
									payment.status === "Paid" 
										? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 ring-green-600/10 dark:ring-green-500/20" 
										: "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 ring-amber-600/10 dark:ring-amber-500/20"
								}`}>
									{payment.status}
								</span>
								<button className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-500 hover:bg-primary-900 dark:hover:bg-primary-400 hover:text-white dark:hover:text-black transition-all">
									<FileText size={18} />
								</button>
							</div>
						</div>
					))}
				</div>
			</Card>
		</div>
	);
};

export default MyPayments;

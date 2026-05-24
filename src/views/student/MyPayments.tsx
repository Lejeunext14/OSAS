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
		<div className="space-y-6">
			<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
				<Card>
					<CreditCard className="mb-3 h-6 w-6 text-primary-900" />
					<p className="text-3xl font-bold text-primary-900">PHP 275.00</p>
					<p className="text-sm font-medium text-gray-500">Total Assessed</p>
				</Card>
				<Card>
					<Receipt className="mb-3 h-6 w-6 text-green-600" />
					<p className="text-3xl font-bold text-green-600">PHP 200.00</p>
					<p className="text-sm font-medium text-gray-500">Paid</p>
				</Card>
				<Card>
					<FileText className="mb-3 h-6 w-6 text-amber-600" />
					<p className="text-3xl font-bold text-amber-600">PHP 75.00</p>
					<p className="text-sm font-medium text-gray-500">Pending</p>
				</Card>
			</div>

			<Card>
				<h2 className="mb-4 text-xl font-bold text-gray-900">My Payments</h2>
				<div className="divide-y divide-gray-100">
					{payments.map((payment) => (
						<div key={payment.label} className="flex items-center justify-between py-4">
							<div>
								<p className="font-medium text-gray-900">{payment.label}</p>
								<p className="text-sm text-gray-500">{payment.amount}</p>
							</div>
							<span className="rounded-full bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700 ring-1 ring-gray-200">
								{payment.status}
							</span>
						</div>
					))}
				</div>
			</Card>
		</div>
	);
};

export default MyPayments;

import React from "react";
import { Card } from "flowbite-react";
import { Download, FileText } from "lucide-react";

const ClearanceForm: React.FC = () => {
	return (
		<Card>
			<div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
				<div className="flex items-start gap-3">
					<FileText className="mt-1 h-6 w-6 text-primary-900" />
					<div>
						<h2 className="text-xl font-bold text-gray-900">Clearance Form</h2>
						<p className="mt-1 text-sm text-gray-500">
							Download or review your clearance form before submitting it to required offices.
						</p>
					</div>
				</div>
				<button
					type="button"
					className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-800"
				>
					<Download className="h-4 w-4" />
					Download Form
				</button>
			</div>
		</Card>
	);
};

export default ClearanceForm;

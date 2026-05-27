import React, { useState } from "react";
import { Button, Label, Select } from "flowbite-react";
import { Settings2, FileJson, FileSpreadsheet } from "lucide-react";
import CustomModal from "../shared/CustomModal";

interface ExportConfigModalProps {
	show: boolean;
	onClose: () => void;
	reportName: string;
}

const ExportConfigModal: React.FC<ExportConfigModalProps> = ({ show, onClose, reportName }) => {
	const [format, setFormat] = useState("CSV");

	return (
		<CustomModal
			show={show}
			onClose={onClose}
			title="Export Configuration"
			subtitle={`Generating: ${reportName}`}
			icon={Settings2}
		>
			<div className="space-y-10">
				<div className="space-y-6 text-left">
					{/* Format Selection */}
					<div className="space-y-3">
						<Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Output Format</Label>
						<div className="grid grid-cols-2 gap-4">
							<button 
								onClick={() => setFormat("CSV")}
								className={`p-6 rounded-3xl border-2 transition-all flex flex-col items-center gap-3 ${format === "CSV" ? 'border-primary-900 bg-primary-50/50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400' : 'border-gray-100 dark:border-gray-800 hover:border-gray-200'}`}
							>
								<FileSpreadsheet size={24} />
								<span className="text-[10px] font-black uppercase tracking-widest">CSV / Excel</span>
							</button>
							<button 
								onClick={() => setFormat("JSON")}
								className={`p-6 rounded-3xl border-2 transition-all flex flex-col items-center gap-3 ${format === "JSON" ? 'border-primary-900 bg-primary-50/50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400' : 'border-gray-100 dark:border-gray-800 hover:border-gray-200'}`}
							>
								<FileJson size={24} />
								<span className="text-[10px] font-black uppercase tracking-widest">JSON Data</span>
							</button>
						</div>
					</div>

					{/* Date Range */}
					<div className="space-y-3">
						<Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Date Range</Label>
						<Select className="[&>div>select]:rounded-2xl [&>div>select]:border-none [&>div>select]:bg-gray-50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:text-gray-100">
							<option>Current Academic Quarter (Q2 2026)</option>
							<option>Previous Quarter (Q1 2026)</option>
							<option>Full Academic Year 2025-2026</option>
							<option>Custom Date Range...</option>
						</Select>
					</div>

					{/* Inclusion Logic */}
					<div className="space-y-3">
						<Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Include Students</Label>
						<Select className="[&>div>select]:rounded-2xl [&>div>select]:border-none [&>div>select]:bg-gray-50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:text-gray-100">
							<option>All Associated Members</option>
							<option>Pending Requirements Only</option>
							<option>Fully Compliant Only</option>
						</Select>
					</div>
				</div>

				<div className="pt-4 flex gap-4">
					<Button
						color="gray"
						onClick={onClose}
						className="flex-1 rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest h-12"
					>
						Dismiss
					</Button>
					<Button
						onClick={onClose}
						className="flex-1 bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest h-12 shadow-lg shadow-primary-900/20"
					>
						Generate {format}
					</Button>
				</div>
			</div>
		</CustomModal>
	);
};

export default ExportConfigModal;

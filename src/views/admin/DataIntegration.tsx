import React from "react";
import { Card, Badge } from "flowbite-react";
import {
	FileSpreadsheet,
	FileCode,
	Table as TableIcon,
	CheckCircle2,
	Info,
	Database,
	History,
	FileText,
	Building2,
	UserCheck,
	Receipt,
	ShieldAlert,
} from "lucide-react";

const DataIntegration: React.FC = () => {
	const importMethods = [
		{
			title: "Import Excel File",
			description: "Upload .xlsx or .xls files",
			icon: FileSpreadsheet,
			color: "text-green-600",
			bg: "bg-green-50",
		},
		{
			title: "Import CSV File",
			description: "Upload .csv files",
			icon: FileCode,
			color: "text-blue-600",
			bg: "bg-blue-50",
		},
		{
			title: "Google Sheets",
			description: "Connect to Google Sheets",
			icon: TableIcon,
			color: "text-primary-900",
			bg: "bg-primary-50",
		},
	];

	const importHistory = [
		{
			file: "students_2024_spring.xlsx",
			type: "Student Records",
			date: "2024-05-15",
			rows: 120,
			updates: 2,
			errors: 0,
			status: "Success",
		},
		{
			file: "organization_members.csv",
			type: "Org Memberships",
			date: "2024-05-14",
			rows: 45,
			updates: 0,
			errors: 0,
			status: "Success",
		},
		{
			file: "violations_report.xlsx",
			type: "Violation Records",
			date: "2024-05-13",
			rows: 8,
			updates: 1,
			errors: 0,
			status: "Success",
		},
		{
			file: "clearance_docs.csv",
			type: "Doc Submissions",
			date: "2024-05-10",
			rows: 67,
			updates: 3,
			errors: 2,
			status: "Partial",
		},
	];

	const dataTypes = [
		{
			title: "Student Records",
			fields: ["ID", "Name", "Course", "Year", "Email", "Contact"],
			icon: UserCheck,
		},
		{
			title: "Org Memberships",
			fields: ["ID", "Org", "Position", "Date Joined"],
			icon: Building2,
		},
		{
			title: "Violation Records",
			fields: ["ID", "Type", "Desc", "Date", "Severity", "Status"],
			icon: ShieldAlert,
		},
		{
			title: "Doc Submissions",
			fields: ["ID", "Type", "Filename", "Date"],
			icon: FileText,
		},
		{
			title: "Receipt Records",
			fields: ["ID", "Receipt#", "Amount", "Date", "Org"],
			icon: Receipt,
		},
		{
			title: "Clearance Status",
			fields: ["ID", "Status", "Verified By", "Date"],
			icon: CheckCircle2,
		},
	];

	return (
		<div className="space-y-12 animate-in fade-in duration-500">
			{/* Header */}
			<div className="text-left">
				<h1 className="text-3xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
					Data Integration
				</h1>
				<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1.5">
					Import and consolidate data from external sources
				</p>
			</div>

			{/* Import Methods */}
			<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
				{importMethods.map((method) => (
					<Card
						key={method.title}
						className="border-none shadow-sm hover:shadow-md transition-all duration-300 group bg-white dark:bg-gray-900 cursor-pointer p-2"
					>
						<div className="flex items-center gap-6 p-2">
							<div
								className={`p-4 rounded-2xl ${method.bg} dark:bg-primary-900/20 ${method.color} dark:text-primary-400 group-hover:scale-110 transition-transform`}
							>
								<method.icon size={32} />
							</div>
							<div className="text-left">
								<p className="text-lg font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
									{method.title}
								</p>
								<p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
									{method.description}
								</p>
							</div>
						</div>
					</Card>
				))}
			</div>

			{/* Standardization Banner */}
			<Card className="border-none shadow-sm bg-primary-900 text-white overflow-hidden relative">
				<div className="absolute top-0 right-0 p-8 opacity-10">
					<Database size={120} />
				</div>
				<div className="relative z-10 p-2 text-left">
					<div className="flex items-center gap-3 mb-6">
						<Info className="text-primary-400" />
						<h2 className="text-xl font-black uppercase tracking-tight">
							Data Standardization Protocol
						</h2>
					</div>
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
						{[
							{ label: "Student IDs", desc: "Normalized to YYYY-XXXXX format" },
							{ label: "Names", desc: "Capitalized and trimmed for consistency" },
							{ label: "Dates", desc: "Converted to YYYY-MM-DD format" },
							{ label: "Duplicates", desc: "Detected and flagged for review" },
							{ label: "Missing Fields", desc: "Identified and reported" },
						].map((item) => (
							<div key={item.label}>
								<p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-300 mb-1">
									{item.label}
								</p>
								<p className="text-xs font-bold text-white/80 leading-relaxed">
									{item.desc}
								</p>
							</div>
						))}
					</div>
				</div>
			</Card>

			{/* Import History */}
			<div className="space-y-6">
				<div className="flex items-center gap-3 text-left">
					<History className="text-gray-400" />
					<h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
						Import History
					</h2>
				</div>
				<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
					<div className="overflow-x-auto">
						<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
							<thead>
								<tr className="bg-gray-50/50 dark:bg-gray-800/50">
									<th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Source File
									</th>
									<th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Data Type
									</th>
									<th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Import Date
									</th>
									<th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Rows
									</th>
									<th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Updates
									</th>
									<th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Errors
									</th>
									<th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
										Status
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
								{importHistory.map((row, idx) => (
									<tr
										key={idx}
										className="group hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-colors"
									>
										<td className="whitespace-nowrap px-10 py-6 font-bold text-gray-900 dark:text-white">
											{row.file}
										</td>
										<td className="px-10 py-6 text-xs font-semibold text-gray-500">
											{row.type}
										</td>
										<td className="px-10 py-6 text-xs font-semibold text-gray-500">
											{row.date}
										</td>
										<td className="px-10 py-6 text-xs font-semibold text-gray-900 dark:text-white">
											{row.rows}
										</td>
										<td className="px-10 py-6 text-xs font-semibold text-blue-600">
											{row.updates}
										</td>
										<td className="px-10 py-6 text-xs font-semibold text-red-600">
											{row.errors}
										</td>
										<td className="px-10 py-6">
											<Badge
												color={row.status === "Success" ? "success" : "warning"}
												className="uppercase text-[10px] font-black tracking-widest rounded-full px-3"
											>
												{row.status}
											</Badge>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</Card>
			</div>

			{/* Supported Data Types */}
			<div className="space-y-6">
				<div className="flex items-center gap-3 text-left">
					<Database className="text-gray-400" />
					<h2 className="text-xl font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
						Supported Data Types Reference
					</h2>
				</div>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
					{dataTypes.map((type) => (
						<Card
							key={type.title}
							className="border-none shadow-sm bg-white dark:bg-gray-900"
						>
							<div className="flex items-center gap-4 mb-4 text-left">
								<div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-primary-900 dark:text-primary-400">
									<type.icon size={20} />
								</div>
								<h3 className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
									{type.title}
								</h3>
							</div>
							<div className="flex flex-wrap gap-2 text-left">
								{type.fields.map((field) => (
									<Badge
										key={field}
										color="gray"
										className="text-[9px] font-bold uppercase tracking-widest bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400"
									>
										{field}
									</Badge>
								))}
							</div>
						</Card>
					))}
				</div>
			</div>
		</div>
	);
};

export default DataIntegration;

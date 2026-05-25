import React, { useMemo, useState } from "react";
import { Card, Select } from "flowbite-react";
import { Download, FileBarChart, FileText, Search, Filter, ExternalLink } from "lucide-react";
import ReportViewerModal from "../../components/admin/ReportViewerModal";

interface OrganizationReport {
	id: string;
	name: string;
	orgName: string;
	category: string;
	uploadDate: string;
	fileSize: string;
	fileType: string;
	status: string;
	description: string;
}

const orgReports: OrganizationReport[] = [
	{
		id: "DOC-2026-001",
		name: "Annual Activity Proposal",
		orgName: "SSG",
		category: "Student Government",
		uploadDate: "May 24, 2026",
		fileSize: "2.4 MB",
		fileType: "PDF",
		status: "Verified",
		description: "Comprehensive breakdown of planned campus-wide events and budget allocations for the upcoming academic year.",
	},
	{
		id: "DOC-2026-002",
		name: "IT Workshop Liquidation",
		orgName: "PADC",
		category: "BSIT",
		uploadDate: "May 22, 2026",
		fileSize: "1.1 MB",
		fileType: "XLSX",
		status: "Pending",
		description: "Financial report and receipt documentation for the 'Cloud Fundamentals' seminar held at the Multi-purpose Hall.",
	},
	{
		id: "DOC-2026-003",
		name: "Membership Registry Update",
		orgName: "OM",
		category: "BSBA-OM",
		uploadDate: "May 20, 2026",
		fileSize: "850 KB",
		fileType: "PDF",
		status: "Verified",
		description: "Updated list of active officers and registered members for the second semester of 2026.",
	},
];

const statusStyles: Record<string, string> = {
	Verified: "bg-green-50 text-green-700 ring-green-600/20 dark:bg-green-900/20 dark:text-green-500 dark:ring-green-400/20",
	Pending: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/20 dark:text-amber-500 dark:ring-amber-400/20",
};

const Report: React.FC = () => {
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedReport, setSelectedStudent] = useState<OrganizationReport | null>(null);
	const [selectedCategory, setSelectedCategory] = useState<string>("All");

	const categories = ["All", "Student Government", "BSIT", "BSBA-OM", "BSBA-FM", "BEeD"];

	const filteredReports = useMemo(() => {
		return orgReports.filter(report => {
			const matchesSearch = report.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
								 report.orgName.toLowerCase().includes(searchTerm.toLowerCase()) ||
								 report.id.toLowerCase().includes(searchTerm.toLowerCase());
			const matchesCategory = selectedCategory === "All" || report.category === selectedCategory;
			return matchesSearch && matchesCategory;
		});
	}, [searchTerm, selectedCategory]);

	return (
		<div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
			{/* Summary Grid */}
			<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
				{[
					{ label: "Total Submissions", val: "154", icon: FileText, color: "text-primary-900", bg: "bg-primary-50" },
					{ label: "Verified Docs", val: "132", icon: Download, color: "text-green-600", bg: "bg-green-50" },
					{ label: "Pending Review", val: "22", icon: FileBarChart, color: "text-amber-600", bg: "bg-amber-50" },
				].map((stat) => (
					<Card key={stat.label} className="border-none shadow-sm group hover:shadow-md transition-all p-4 bg-white dark:bg-gray-900 cursor-pointer">
						<div className="flex items-center justify-between">
							<div className="text-left">
								<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2">{stat.label}</p>
								<p className={`text-5xl font-black ${stat.color} dark:text-opacity-90 tracking-tighter`}>{stat.val}</p>
							</div>
							<div className={`p-4 rounded-2xl ${stat.bg} dark:bg-gray-800 group-hover:scale-110 transition-transform`}>
								<stat.icon className={`h-7 w-7 ${stat.color}`} />
							</div>
						</div>
					</Card>
				))}
			</div>

			{/* Main Content */}
			<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
				<div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 flex flex-col xl:flex-row xl:items-end justify-between gap-10">
					<div className="space-y-8 flex-1">
						<div className="text-left">
							<h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase leading-none">Organization Archive</h2>
							<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-3">Centralized repository for group submissions</p>
						</div>

						<div className="relative max-w-2xl">
							<div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
								<Search className="h-5 w-5 text-gray-400 dark:text-gray-500" />
							</div>
							<input
								type="text"
								placeholder="Search documents, group names, or IDs..."
								className="block w-full pl-14 pr-6 py-4 bg-gray-50 dark:bg-gray-800 border-none rounded-2xl text-base font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 transition-all"
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
							/>
						</div>
					</div>

					<div className="flex flex-col sm:flex-row items-stretch gap-6">
						<div className="flex flex-col justify-end gap-3 text-left min-w-[240px]">
							<div className="flex items-center gap-2 text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em] ml-1">
								<Filter size={12} />
								Filter Category
							</div>
							<Select
								value={selectedCategory}
								onChange={(e) => setSelectedCategory(e.target.value)}
								className="[&>div>select]:rounded-2xl [&>div>select]:border-gray-100 [&>div>select]:bg-gray-50 dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:border-gray-700 [&>div>select]:p-4 [&>div>select]:text-xs [&>div>select]:font-black [&>div>select]:uppercase [&>div>select]:tracking-widest"
							>
								{categories.map(cat => (
									<option key={cat} value={cat} className="dark:bg-gray-900">
										{cat === "All" ? "All Categories" : cat}
									</option>
								))}
							</Select>
						</div>
					</div>
				</div>

				<div className="overflow-x-auto">
					<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
						<thead>
							<tr className="bg-gray-50/50 dark:bg-gray-800/50">
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Document</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Origin</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Category</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500">Verification</th>
								<th className="px-10 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 text-right">Action</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
							{filteredReports.map((report) => (
								<tr 
									key={report.id} 
									onClick={() => setSelectedStudent(report)}
									className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors cursor-pointer"
								>
									<td className="whitespace-nowrap px-10 py-6">
										<div className="flex items-center gap-6">
											<div className="h-12 w-12 rounded-2xl bg-primary-900/5 dark:bg-primary-400/10 flex items-center justify-center text-primary-900 dark:text-primary-400 group-hover:bg-primary-900 dark:group-hover:bg-primary-400 group-hover:text-white dark:group-hover:text-black transition-all">
												<FileText size={20} />
											</div>
											<div>
												<p className="text-base font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors">
													{report.name}
												</p>
												<p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1 font-mono">
													#{report.id} • {report.fileType}
												</p>
											</div>
										</div>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<p className="text-sm font-bold text-gray-700 dark:text-gray-300 tracking-tight uppercase">{report.orgName}</p>
										<p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">{report.uploadDate}</p>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-gray-50 dark:bg-gray-800 text-[10px] font-bold text-gray-600 dark:text-gray-400 border border-gray-100 dark:border-gray-700">
											{report.category}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6">
										<span className={`inline-flex rounded-2xl px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset ${statusStyles[report.status]}`}>
											{report.status}
										</span>
									</td>
									<td className="whitespace-nowrap px-10 py-6 text-right">
										<div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 group-hover:border-primary-900 dark:group-hover:border-primary-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-all">
											<ExternalLink className="h-4 w-4" />
											Inspect
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</Card>

			<ReportViewerModal 
				report={selectedReport} 
				onClose={() => setSelectedStudent(null)} 
			/>
		</div>
	);
};

export default Report;

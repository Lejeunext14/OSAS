import React from "react";
import type { ImportBatchRow } from "../../../services/api";
import TablePagination, { usePagination } from "../../shared/TablePagination";

const ACTION_STYLES: Record<string, string> = {
	CREATED:
		"bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/20 dark:text-emerald-500 dark:ring-emerald-400/20",
	UPDATED:
		"bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-900/20 dark:text-blue-500 dark:ring-blue-400/20",
};

const COLUMNS: { key: keyof ImportBatchRow; label: string }[] = [
	{ key: "rowNumber", label: "Row #" },
	{ key: "schoolId", label: "Student ID" },
	{ key: "firstName", label: "First Name" },
	{ key: "lastName", label: "Last Name" },
	{ key: "course", label: "Course" },
	{ key: "yearLevel", label: "Year" },
	{ key: "section", label: "Section" },
	{ key: "department", label: "Department" },
	{ key: "campus", label: "Campus" },
	{ key: "action", label: "Action" },
];

const ImportPreviewTable: React.FC<{ rows: ImportBatchRow[] }> = ({ rows }) => {
	const { page, setPage, totalPages, totalItems, pageSize, paginatedItems } = usePagination(rows);
	return (
		<div className="overflow-hidden rounded-2xl border border-gray-100 dark:border-gray-800">
			<div className="overflow-x-auto max-h-[420px] overflow-y-auto">
			<table className="w-full min-w-[720px] text-left">
				<thead className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-800/90 backdrop-blur">
					<tr>
						{COLUMNS.map((col) => (
							<th
								key={col.key}
								className="px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 whitespace-nowrap"
							>
								{col.label}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-y divide-gray-50 dark:divide-gray-800">
					{paginatedItems.map((row) => {
						const actionStyle =
							ACTION_STYLES[row.action] ??
							"bg-gray-50 text-gray-600 ring-gray-600/20 dark:bg-gray-900/20 dark:text-gray-400 dark:ring-gray-400/20";
						return (
							<tr key={row.rowNumber} className="bg-white dark:bg-gray-900">
								{COLUMNS.map((col) =>
									col.key === "action" ? (
										<td key={col.key} className="px-4 py-3">
											<span
												className={`inline-flex rounded-2xl px-4 py-1.5 text-[10px] font-black uppercase tracking-widest ring-1 ring-inset whitespace-nowrap ${actionStyle}`}
											>
												{row.action}
											</span>
										</td>
									) : (
										<td
											key={col.key}
											className="px-4 py-3 text-sm font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap"
										>
											{String(row[col.key] ?? "—")}
										</td>
									)
								)}
							</tr>
						);
					})}
				</tbody>
			</table>
			</div>
			<TablePagination
				page={page}
				totalPages={totalPages}
				totalItems={totalItems}
				pageSize={pageSize}
				onPageChange={setPage}
			/>
		</div>
	);
};

export default ImportPreviewTable;
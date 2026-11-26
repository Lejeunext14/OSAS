import React, { useMemo, useState } from "react";
import { Card } from "flowbite-react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search, Inbox } from "lucide-react";
import TablePagination, { usePagination } from "../../shared/TablePagination";

export interface GrandTableColumn<T> {
	key: string;
	label: string;
	sortable?: boolean;
	render?: (row: T) => React.ReactNode;
	getSortValue?: (row: T) => string | number;
	getCsvValue?: (row: T) => string | number;
}

interface GrandTableProps<T> {
	columns: GrandTableColumn<T>[];
	rows: T[];
	searchable?: boolean;
	searchKeys?: (row: T) => string;
	csvFileName?: string;
	emptyMessage?: string;
	/** Extra action cell rendered at the end of every row. */
	renderActions?: (row: T) => React.ReactNode;
}

type SortDir = "asc" | "desc";

function primitiveValue(v: unknown): string | number {
	if (v === null || v === undefined) return "";
	if (typeof v === "string") return v;
	if (typeof v === "number") return v;
	if (typeof v === "boolean") return v ? "true" : "false";
	return String(v).toLowerCase();
}

function toCsvCell(v: string | number | boolean | null | undefined): string {
	if (v === null || v === undefined) return "";
	const s = String(v);
	if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
	return s;
}

function downloadCsv(filename: string, headerRow: Array<string | number>, bodyRows: Array<Array<string | number>>): void {
	const lines = [headerRow.map(toCsvCell).join(","), ...bodyRows.map((r) => r.map(toCsvCell).join(","))];
	const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
}

function GrandTable<T>({ columns, rows, searchable = true, searchKeys, csvFileName, emptyMessage, renderActions }: GrandTableProps<T>) {
	const [search, setSearch] = useState("");
	const [sortKey, setSortKey] = useState<string | null>(null);
	const [sortDir, setSortDir] = useState<SortDir>("asc");

	const filtered = useMemo(() => {
		let out = rows;
		if (searchable && search.trim()) {
			const q = search.toLowerCase();
			out = rows.filter((row) => {
				const haystack = searchKeys ? searchKeys(row) : columns.map((c) => primitiveValue((row as Record<string, unknown>)[c.key])).join(" ");
				return haystack.toLowerCase().includes(q);
			});
		}
		if (sortKey) {
			const col = columns.find((c) => c.key === sortKey);
			if (col) {
				const dir = sortDir === "asc" ? 1 : -1;
				out = [...out].sort((a, b) => {
					const va = col.getSortValue ? col.getSortValue(a) : primitiveValue((a as Record<string, unknown>)[col.key]);
					const vb = col.getSortValue ? col.getSortValue(b) : primitiveValue((b as Record<string, unknown>)[col.key]);
					if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
					return String(va).localeCompare(String(vb)) * dir;
				});
			}
		}
		return out;
	}, [rows, search, sortKey, sortDir, searchable, searchKeys, columns]);

	const { page, setPage, totalPages, totalItems, pageSize, paginatedItems: paginatedRows } = usePagination(filtered);

	const handleSort = (col: GrandTableColumn<T>) => {
		if (col.sortable === false) return;
		if (sortKey === col.key) {
			setSortDir((d) => (d === "asc" ? "desc" : "asc"));
		} else {
			setSortKey(col.key);
			setSortDir("asc");
		}
	};

	const handleExport = () => {
		if (columns.length === 0) return;
		const headerRow: Array<string | number> = columns.map((c) => c.label);
		const bodyRows: Array<Array<string | number>> = [];
		for (const row of filtered) {
			bodyRows.push(
				columns.map((c) => {
					if (c.getCsvValue) return c.getCsvValue(row);
					return primitiveValue((row as Record<string, unknown>)[c.key]);
				})
			);
		}
		downloadCsv(csvFileName || `report-${Date.now()}.csv`, headerRow, bodyRows);
	};

	return (
		<Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
			<div className="px-10 pt-8 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
				<div className="relative flex-1 max-w-md">
					<div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
						<Search className="h-5 w-5 text-gray-400 dark:text-gray-500" />
					</div>
					<input
						type="text"
						placeholder="Search records..."
						className="block w-full pl-14 pr-5 py-3.5 bg-gray-50 dark:bg-gray-800 border-none rounded-2xl text-sm font-medium text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-primary-900/10 transition-all"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
					/>
				</div>
				<button
					onClick={handleExport}
					className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:border-primary-900 dark:hover:border-primary-400 hover:text-primary-900 dark:hover:text-primary-400 transition-all"
				>
					<Download className="h-4 w-4" />
					Export CSV
				</button>
			</div>

			<div className="overflow-x-auto">
				<table className="min-w-full divide-y divide-gray-50 dark:divide-gray-800 text-left">
					<thead>
						<tr className="bg-gray-50/50 dark:bg-gray-800/50">
							{columns.map((col) => (
								<th
									key={col.key}
									onClick={() => handleSort(col)}
									className={`px-10 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 whitespace-nowrap ${
										col.sortable === false ? "cursor-default" : "cursor-pointer select-none"
									}`}
								>
									<span className="inline-flex items-center gap-2">
										{col.label}
										{col.sortable === false ? null : sortKey === col.key ? (
											sortDir === "asc" ? (
												<ArrowUp className="h-3.5 w-3.5" />
											) : (
												<ArrowDown className="h-3.5 w-3.5" />
											)
										) : (
											<ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
										)}
									</span>
								</th>
							))}
							{renderActions ? (
								<th className="px-10 py-5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 whitespace-nowrap text-right">
									Action
								</th>
							) : null}
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-50 dark:divide-gray-800 bg-white dark:bg-gray-900">
						{filtered.length === 0 ? (
							<tr>
								<td colSpan={columns.length + (renderActions ? 1 : 0)}>
									<div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
										<div className="h-12 w-12 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-gray-400 dark:text-gray-500">
											<Inbox size={22} />
										</div>
										<p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
											{emptyMessage || "No records"}
										</p>
									</div>
								</td>
							</tr>
						) : (
							paginatedRows.map((row, idx) => (
								<tr key={idx} className="group hover:bg-primary-50/30 dark:hover:bg-primary-900/5 transition-colors">
									{columns.map((col) => (
										<td key={col.key} className="whitespace-nowrap px-10 py-5">
											<div className="text-sm font-bold text-gray-700 dark:text-gray-300 tracking-tight">
												{col.render
													? col.render(row)
													: String((row as Record<string, unknown>)[col.key] ?? "—")}
											</div>
										</td>
									))}
									{renderActions ? (
										<td className="whitespace-nowrap px-10 py-5 text-right">
											<div className="inline-flex items-center justify-end">{renderActions(row)}</div>
										</td>
									) : null}
								</tr>
							))
						)}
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

			<div className="px-10 py-4 border-t border-gray-50 dark:border-gray-800 flex items-center justify-between">
				<p className="text-[11px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
					{filtered.length} record{filtered.length === 1 ? "" : "s"}
				</p>
			</div>
		</Card>
	);
}

export default GrandTable;
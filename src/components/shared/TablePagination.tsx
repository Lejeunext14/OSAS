import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const DEFAULT_TABLE_PAGE_SIZE = 20;

// eslint-disable-next-line react-refresh/only-export-components
export function usePagination<T>(items: readonly T[], pageSize = DEFAULT_TABLE_PAGE_SIZE) {
	const [page, setPage] = useState(1);

	const totalItems = items.length;
	const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
	const safePage = Math.min(Math.max(1, page), totalPages);

	const paginatedItems = useMemo(() => {
		const start = (safePage - 1) * pageSize;
		return items.slice(start, start + pageSize);
	}, [items, safePage, pageSize]);

	return {
		page: safePage,
		setPage,
		totalPages,
		totalItems,
		pageSize,
		paginatedItems,
	};
}

interface TablePaginationProps {
	page: number;
	totalPages: number;
	totalItems: number;
	pageSize?: number;
	onPageChange: (page: number) => void;
}

function getPageNumbers(page: number, totalPages: number): Array<number | "ellipsis"> {
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, i) => i + 1);
	}
	const pages: Array<number | "ellipsis"> = [1];
	if (page > 3) pages.push("ellipsis");
	const start = Math.max(2, page - 1);
	const end = Math.min(totalPages - 1, page + 1);
	for (let i = start; i <= end; i++) {
		pages.push(i);
	}
	if (page < totalPages - 2) pages.push("ellipsis");
	pages.push(totalPages);
	return pages;
}

export const TablePagination: React.FC<TablePaginationProps> = ({
	page,
	totalPages,
	totalItems,
	pageSize = DEFAULT_TABLE_PAGE_SIZE,
	onPageChange,
}) => {
	if (totalPages <= 1) return null;

	const startItem = (page - 1) * pageSize + 1;
	const endItem = Math.min(page * pageSize, totalItems);
	const pageNumbers = getPageNumbers(page, totalPages);

	return (
		<div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 sm:px-8 py-4 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
			<p className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">
				Showing {startItem}–{endItem} of {totalItems}
			</p>
			<div className="flex items-center gap-1.5">
				<button
					type="button"
					onClick={() => onPageChange(Math.max(1, page - 1))}
					disabled={page <= 1}
					className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
					aria-label="Previous page"
				>
					<ChevronLeft size={14} />
					Prev
				</button>

				{pageNumbers.map((item, idx) =>
					item === "ellipsis" ? (
						<span
							key={`ellipsis-${idx}`}
							className="px-2 text-xs font-bold text-gray-400 dark:text-gray-500 select-none"
						>
							…
						</span>
					) : (
						<button
							key={item}
							type="button"
							onClick={() => onPageChange(item)}
							className={`min-w-[32px] h-8 px-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-colors ${
								item === page
									? "bg-primary-900 text-white shadow-sm"
									: "border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
							}`}
						>
							{item}
						</button>
					)
				)}

				<button
					type="button"
					onClick={() => onPageChange(Math.min(totalPages, page + 1))}
					disabled={page >= totalPages}
					className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
					aria-label="Next page"
				>
					Next
					<ChevronRight size={14} />
				</button>
			</div>
		</div>
	);
};

export default TablePagination;

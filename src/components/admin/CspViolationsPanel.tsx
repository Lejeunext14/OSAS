import React, { useEffect, useState } from 'react';
import { Card } from 'flowbite-react';
import { ShieldAlert, RefreshCw } from 'lucide-react';
import { api, type CspViolationReport } from '../../services/api';
import TablePagination, { usePagination } from '../shared/TablePagination';

/**
 * Admin-only list of Content-Security-Policy violations reported by browsers.
 * Reports are collected by POST /security/csp-report (see vercel.json CSP).
 */
const CspViolationsPanel: React.FC = () => {
  const [items, setItems] = useState<CspViolationReport[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const { page, setPage, totalPages, totalItems, pageSize, paginatedItems } = usePagination(items);

  useEffect(() => {
    let cancelled = false;
    api.security
      .getCspViolations()
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setTotal(data.total);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Could not load CSP violations');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const refresh = () => {
    setLoading(true);
    setRefreshKey((key) => key + 1);
  };

  return (
    <Card className="border-none shadow-sm p-8 bg-white dark:bg-gray-900">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3">
          <ShieldAlert className="h-5 w-5 text-primary-900 dark:text-primary-400" />
          <div>
            <h2 className="text-lg font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
              CSP Violations
            </h2>
            <p className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest">
              {total} report{total === 1 ? '' : 's'} blocked by the content security policy
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-none shadow-sm disabled:opacity-40"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error ? (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs font-bold text-red-600 dark:text-red-400">
          {error}
        </div>
      ) : loading && items.length === 0 ? (
        <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Loading reports...</p>
      ) : items.length === 0 ? (
        <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
          No violations reported. Nothing on the page is being blocked.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800">
                {['When', 'Directive', 'Blocked', 'Page', 'Source'].map((heading) => (
                  <th
                    key={heading}
                    className="py-3 pr-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 dark:text-gray-500 whitespace-nowrap"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map((item) => (
                <tr key={item.id} className="border-b border-gray-50 dark:border-gray-800/60 align-top">
                  <td className="py-3 pr-6 text-xs font-bold text-gray-700 dark:text-gray-300 whitespace-nowrap">
                    {new Date(item.createdAt).toLocaleString()}
                  </td>
                  <td className="py-3 pr-6 text-xs font-mono text-gray-600 dark:text-gray-400 whitespace-nowrap">
                    {item.directive ?? '—'}
                  </td>
                  <td className="py-3 pr-6 text-xs font-mono text-gray-600 dark:text-gray-400 break-all max-w-[220px]">
                    {item.blockedUri ?? '—'}
                  </td>
                  <td className="py-3 pr-6 text-xs font-mono text-gray-600 dark:text-gray-400 break-all max-w-[220px]">
                    {item.documentUri ?? '—'}
                  </td>
                  <td className="py-3 text-xs font-mono text-gray-500 dark:text-gray-500 break-all max-w-[220px]">
                    {item.sourceFile ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TablePagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
          />
          {total > items.length ? (
            <p className="pt-4 text-[10px] font-bold uppercase tracking-widest text-gray-400">
              Showing the latest {items.length} of {total} reports
            </p>
          ) : null}
        </div>
      )}
    </Card>
  );
};

export default CspViolationsPanel;

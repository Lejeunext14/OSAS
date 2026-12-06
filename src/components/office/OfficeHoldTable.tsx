import React from "react";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { api, type OfficeHoldRecord } from "../../services/api";
import { useToast } from "../../context/ToastContext";

interface OfficeHoldTableProps {
  holds: OfficeHoldRecord[];
  loading?: boolean;
  onUpdated: () => void;
}

const statusBadge = (status: OfficeHoldRecord["status"]) => {
  if (status === "ACTIVE") return "bg-red-50 text-red-700 border-red-100 dark:bg-red-900/20 dark:text-red-400 dark:border-red-900/30";
  if (status === "WAIVED") return "bg-gray-50 text-gray-600 border-gray-100 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700";
  return "bg-green-50 text-green-700 border-green-100 dark:bg-green-900/20 dark:text-green-400 dark:border-green-900/30";
};

const OfficeHoldTable: React.FC<OfficeHoldTableProps> = ({ holds, loading, onUpdated }) => {
  const toast = useToast();
  const [resolving, setResolving] = React.useState<string | null>(null);

  const resolve = async (hold: OfficeHoldRecord, status: "RESOLVED" | "WAIVED") => {
    if (!window.confirm(`${status === "RESOLVED" ? "Resolve" : "Waive"} this hold for ${hold.student.name || hold.student.schoolId}?`)) {
      return;
    }
    setResolving(hold.id);
    try {
      await api.officeHolds.update(hold.id, { status });
      toast.success(status === "RESOLVED" ? "Hold Resolved" : "Hold Waived", `${hold.officeName} · ${hold.student.schoolId}`);
      onUpdated();
    } catch (err) {
      toast.error("Could Not Update Hold", err instanceof Error ? err.message : undefined);
    } finally {
      setResolving(null);
    }
  };

  if (loading) {
    return <p className="text-sm font-bold text-gray-400 py-10 text-center">Loading office holds...</p>;
  }

  if (holds.length === 0) {
    return (
      <div className="text-center py-14">
        <ShieldAlert className="mx-auto text-gray-300 dark:text-gray-700 mb-3" size={32} />
        <p className="text-sm font-black text-gray-500 dark:text-gray-400">No office holds found</p>
        <p className="text-xs font-medium text-gray-400 mt-1">Active cross-office holds will appear here.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left min-w-[900px]">
        <thead>
          <tr className="border-b border-gray-100 dark:border-gray-800">
            <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Student</th>
            <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Office</th>
            <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Reason</th>
            <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Term</th>
            <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Status</th>
            <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50 dark:divide-gray-800/60">
          {holds.map((hold) => (
            <tr key={hold.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/20">
              <td className="py-3 px-4">
                <p className="text-sm font-black text-gray-900 dark:text-white">{hold.student.name || "Unnamed student"}</p>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  {hold.student.schoolId} · {hold.student.course || "No course"}
                </p>
              </td>
              <td className="py-3 px-4">
                <p className="text-xs font-black text-gray-700 dark:text-gray-300">{hold.officeName}</p>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{hold.officeCode}</p>
              </td>
              <td className="py-3 px-4 max-w-[280px]">
                <p className="text-xs font-medium text-gray-700 dark:text-gray-300 line-clamp-2">{hold.reason}</p>
                {hold.notes && <p className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">{hold.notes}</p>}
              </td>
              <td className="py-3 px-4 text-xs font-bold text-gray-500 dark:text-gray-400">
                {hold.termLabel || "All terms"}
              </td>
              <td className="py-3 px-4">
                <span className={`inline-flex px-2.5 py-1 rounded-lg border text-[9px] font-black uppercase tracking-widest ${statusBadge(hold.status)}`}>
                  {hold.status}
                </span>
                {hold.resolvedAt && (
                  <p className="text-[9px] font-bold text-gray-400 mt-1">
                    {new Date(hold.resolvedAt).toLocaleDateString()}
                  </p>
                )}
              </td>
              <td className="py-3 px-4 text-right">
                {hold.status === "ACTIVE" ? (
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resolve(hold, "RESOLVED")}
                      disabled={resolving === hold.id}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[10px] font-black uppercase tracking-widest text-green-700 bg-green-50 hover:bg-green-100 disabled:opacity-50 dark:bg-green-900/20 dark:text-green-400"
                    >
                      <CheckCircle2 size={13} /> Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => resolve(hold, "WAIVED")}
                      disabled={resolving === hold.id}
                      className="rounded-lg px-3 py-2 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:bg-gray-100 disabled:opacity-50 dark:hover:bg-gray-800"
                    >
                      Waive
                    </button>
                  </div>
                ) : (
                  <span className="text-[10px] font-bold text-gray-400">
                    {hold.resolvedBy?.name || "Closed"}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default OfficeHoldTable;

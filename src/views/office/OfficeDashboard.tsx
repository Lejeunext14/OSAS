import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Search, ShieldAlert } from "lucide-react";
import { Card } from "flowbite-react";
import { api, type OfficeHoldRecord, type OfficeHoldSummary, type OfficeUnitRecord } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import OfficeHoldModal from "../../components/office/OfficeHoldModal";

const inputClass =
  "w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900/10";

const OfficeDashboard: React.FC = () => {
  const toast = useToast();
  const [offices, setOffices] = useState<OfficeUnitRecord[]>([]);
  const [summary, setSummary] = useState<OfficeHoldSummary | null>(null);
  const [holds, setHolds] = useState<OfficeHoldRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [search, setSearch] = useState("");
  const [showHoldModal, setShowHoldModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [officeRows, holdSummary, holdRows] = await Promise.all([
        api.offices.list(),
        api.officeHolds.summary(),
        api.officeHolds.list({ status: "ALL" }),
      ]);
      setOffices(officeRows);
      setSummary(holdSummary);
      setHolds(holdRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load office holds");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const office = offices[0] ?? null;

  const filteredHolds = useMemo(() => {
    const term = search.trim().toLowerCase();
    return holds.filter((hold) => {
      if (statusFilter !== "ALL" && hold.status !== statusFilter) return false;
      if (!term) return true;
      return [hold.student.name, hold.student.schoolId, hold.reason].some((value) =>
        (value || "").toLowerCase().includes(term)
      );
    });
  }, [holds, search, statusFilter]);

  const resolve = async (hold: OfficeHoldRecord, status: "RESOLVED" | "WAIVED") => {
    if (!window.confirm(`Mark this hold as ${status.toLowerCase()} for ${hold.student.name || hold.student.schoolId}?`)) {
      return;
    }
    try {
      await api.officeHolds.update(hold.id, { status });
      toast.success(status === "RESOLVED" ? "Hold Resolved" : "Hold Waived", hold.student.schoolId);
      await load();
    } catch (err) {
      toast.error("Could Not Update Hold", err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="text-left">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-900 dark:text-primary-400 mb-2">
            Office Portal
          </p>
          <h1 className="text-3xl font-black tracking-tight text-gray-900 dark:text-white uppercase">
            {office?.name || "Office Holds"}
          </h1>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2 max-w-2xl">
            Manage your office's clearance holds. Only holds from your office are visible here.
          </p>
        </div>
        <button
          onClick={() => setShowHoldModal(true)}
          disabled={!office}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-900 px-6 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-primary-800 disabled:opacity-50"
        >
          <ShieldAlert size={15} /> Place Hold
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-100 dark:border-red-900/30 bg-red-50 dark:bg-red-900/20 p-4 text-sm font-bold text-red-700 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <Card className="border-none shadow-sm bg-white dark:bg-gray-900 rounded-xl">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Active Holds</p>
          <p className="text-3xl font-black text-gray-900 dark:text-white mt-2">{summary?.totalActiveHolds ?? 0}</p>
          <p className="text-xs font-bold text-gray-400 mt-1">From {office?.name || "your office"}</p>
        </Card>
        <Card className="border-none shadow-sm bg-white dark:bg-gray-900 rounded-xl">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Students Blocked</p>
          <p className="text-3xl font-black text-gray-900 dark:text-white mt-2">{summary?.totalStudentsAffected ?? 0}</p>
          <p className="text-xs font-bold text-gray-400 mt-1">Unique students with active holds</p>
        </Card>
        <Card className="border-none shadow-sm bg-white dark:bg-gray-900 rounded-xl">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Office Code</p>
          <p className="text-3xl font-black text-gray-900 dark:text-white mt-2">{office?.code || "—"}</p>
          <p className="text-xs font-bold text-gray-400 mt-1 flex items-center gap-1.5"><Building2 size={12} /> {office?.name || "Unassigned"}</p>
        </Card>
      </div>

      <Card className="border-none shadow-sm bg-white dark:bg-gray-900 rounded-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Hold Records</h2>
            <p className="text-xs font-medium text-gray-400">Resolve a hold once the student settles the requirement.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student or reason..."
                className={`${inputClass} pl-9 min-w-[240px]`}
              />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${inputClass} min-w-[140px]`}>
              <option value="ACTIVE">Active</option>
              <option value="RESOLVED">Resolved</option>
              <option value="WAIVED">Waived</option>
              <option value="ALL">All statuses</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="text-sm font-bold text-gray-400 py-10 text-center">Loading office holds...</p>
        ) : filteredHolds.length === 0 ? (
          <div className="text-center py-14">
            <ShieldAlert className="mx-auto text-gray-300 dark:text-gray-700 mb-3" size={32} />
            <p className="text-sm font-black text-gray-500 dark:text-gray-400">No office holds found</p>
            <p className="text-xs font-medium text-gray-400 mt-1">Place a hold when your office has a pending accountability.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[820px]">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800">
                  <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Student</th>
                  <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Reason</th>
                  <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Term</th>
                  <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400">Status</th>
                  <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800/60">
                {filteredHolds.map((hold) => (
                  <tr key={hold.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/20">
                    <td className="py-3 px-4">
                      <p className="text-sm font-black text-gray-900 dark:text-white">{hold.student.name || "Unnamed student"}</p>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                        {hold.student.schoolId} · {hold.student.course || "No course"}
                      </p>
                    </td>
                    <td className="py-3 px-4 max-w-[300px]">
                      <p className="text-xs font-medium text-gray-700 dark:text-gray-300">{hold.reason}</p>
                      {hold.notes && <p className="text-[10px] text-gray-400 mt-0.5">{hold.notes}</p>}
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-gray-500 dark:text-gray-400">{hold.termLabel || "All terms"}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-lg border text-[9px] font-black uppercase tracking-widest ${
                        hold.status === "ACTIVE"
                          ? "bg-red-50 text-red-700 border-red-100 dark:bg-red-900/20 dark:text-red-400 dark:border-red-900/30"
                          : "bg-green-50 text-green-700 border-green-100 dark:bg-green-900/20 dark:text-green-400 dark:border-green-900/30"
                      }`}>
                        {hold.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {hold.status === "ACTIVE" ? (
                        <div className="inline-flex gap-2">
                          <button onClick={() => resolve(hold, "RESOLVED")} className="rounded-lg bg-green-50 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-green-700 hover:bg-green-100 dark:bg-green-900/20 dark:text-green-400">Resolve</button>
                          <button onClick={() => resolve(hold, "WAIVED")} className="rounded-lg px-3 py-2 text-[10px] font-black uppercase tracking-widest text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800">Waive</button>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold text-gray-400">{hold.resolvedBy?.name || "Closed"}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <OfficeHoldModal
        show={showHoldModal}
        onClose={() => setShowHoldModal(false)}
        onCreated={load}
        offices={offices}
        fixedOfficeId={office?.id}
      />
    </div>
  );
};

export default OfficeDashboard;

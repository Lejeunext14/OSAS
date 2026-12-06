import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Building2, Plus, Search, ShieldAlert, Users } from "lucide-react";
import { Card } from "flowbite-react";
import { api, type OfficeHoldRecord, type OfficeHoldSummary, type OfficeUnitRecord } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import OfficeHoldModal from "../../components/office/OfficeHoldModal";
import OfficeHoldTable from "../../components/office/OfficeHoldTable";
import OfficeAccessModal from "../../components/office/OfficeAccessModal";
import CustomModal from "../../components/shared/CustomModal";

const inputClass =
  "w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900/10";

const OfficeHolds: React.FC = () => {
  const toast = useToast();
  const [offices, setOffices] = useState<OfficeUnitRecord[]>([]);
  const [summary, setSummary] = useState<OfficeHoldSummary | null>(null);
  const [holds, setHolds] = useState<OfficeHoldRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [search, setSearch] = useState("");
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [accessOffice, setAccessOffice] = useState<OfficeUnitRecord | null>(null);
  const [showOfficeModal, setShowOfficeModal] = useState(false);
  const [savingOffice, setSavingOffice] = useState(false);
  const [officeForm, setOfficeForm] = useState({ code: "", name: "", description: "" });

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

  const filteredHolds = useMemo(() => {
    const term = search.trim().toLowerCase();
    return holds.filter((hold) => {
      if (statusFilter !== "ALL" && hold.status !== statusFilter) return false;
      if (!term) return true;
      return [
        hold.student.name,
        hold.student.schoolId,
        hold.officeName,
        hold.reason,
        hold.termLabel,
      ].some((value) => (value || "").toLowerCase().includes(term));
    });
  }, [holds, search, statusFilter]);

  const handleCreateOffice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOffice(true);
    try {
      await api.offices.create(officeForm);
      toast.success("Office Created", officeForm.name);
      setShowOfficeModal(false);
      setOfficeForm({ code: "", name: "", description: "" });
      await load();
    } catch (err) {
      toast.error("Could Not Create Office", err instanceof Error ? err.message : undefined);
    } finally {
      setSavingOffice(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="text-left">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-900 dark:text-primary-400 mb-2">
            Cross-Office Accountability
          </p>
          <h1 className="text-3xl font-black tracking-tight text-gray-900 dark:text-white uppercase">
            Office Holds
          </h1>
          <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mt-2 max-w-2xl">
            Place and resolve Clinic, Admission, Guidance, Marketing, and NSRP holds. Active holds block clearance until resolved.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowOfficeModal(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-5 py-3 text-xs font-black uppercase tracking-widest text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <Plus size={15} /> Add Office
          </button>
          <button
            onClick={() => setShowHoldModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-primary-900 px-6 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-primary-800"
          >
            <ShieldAlert size={15} /> Place Hold
          </button>
        </div>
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
          <p className="text-xs font-bold text-gray-400 mt-1">Across all office units</p>
        </Card>
        <Card className="border-none shadow-sm bg-white dark:bg-gray-900 rounded-xl">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Students Blocked</p>
          <p className="text-3xl font-black text-gray-900 dark:text-white mt-2">{summary?.totalStudentsAffected ?? 0}</p>
          <p className="text-xs font-bold text-gray-400 mt-1">Unique students with active holds</p>
        </Card>
        <Card className="border-none shadow-sm bg-white dark:bg-gray-900 rounded-xl">
          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Office Units</p>
          <p className="text-3xl font-black text-gray-900 dark:text-white mt-2">{offices.length}</p>
          <p className="text-xs font-bold text-gray-400 mt-1">Configured cross-office units</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {offices.map((office) => (
          <div key={office.id} className="rounded-xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
                  <Building2 size={18} />
                </div>
                <div>
                  <p className="text-sm font-black text-gray-900 dark:text-white">{office.name}</p>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{office.code}</p>
                </div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-widest ${
                office.activeHoldCount > 0
                  ? "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                  : "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400"
              }`}>
                {office.activeHoldCount} active
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs font-bold text-gray-400">{office.staffCount} focal account{office.staffCount === 1 ? "" : "s"}</p>
              <button
                onClick={() => setAccessOffice(office)}
                className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-primary-900 dark:text-primary-400 hover:underline"
              >
                <Users size={13} /> Access
              </button>
            </div>
          </div>
        ))}
      </div>

      <Card className="border-none shadow-sm bg-white dark:bg-gray-900 rounded-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-black text-gray-900 dark:text-white uppercase tracking-tight">Hold Records</h2>
            <p className="text-xs font-medium text-gray-400">Every office hold is auditable and clearance-blocking while active.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, office, reason..."
                className={`${inputClass} pl-9 min-w-[260px]`}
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
        <OfficeHoldTable holds={filteredHolds} loading={loading} onUpdated={load} />
      </Card>

      <OfficeHoldModal
        show={showHoldModal}
        onClose={() => setShowHoldModal(false)}
        onCreated={load}
        offices={offices}
      />
      <OfficeAccessModal
        show={Boolean(accessOffice)}
        office={accessOffice}
        onClose={() => setAccessOffice(null)}
        onChanged={load}
      />

      <CustomModal
        show={showOfficeModal}
        onClose={() => setShowOfficeModal(false)}
        title="Add Office Unit"
        subtitle="Create a cross-office accountability unit"
        icon={Building2}
      >
        <form onSubmit={handleCreateOffice} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input className={inputClass} placeholder="Code (e.g. CLINIC)" value={officeForm.code} onChange={(e) => setOfficeForm((p) => ({ ...p, code: e.target.value }))} required />
            <input className={inputClass} placeholder="Office name" value={officeForm.name} onChange={(e) => setOfficeForm((p) => ({ ...p, name: e.target.value }))} required />
          </div>
          <textarea className={inputClass} rows={3} placeholder="Description (optional)" value={officeForm.description} onChange={(e) => setOfficeForm((p) => ({ ...p, description: e.target.value }))} />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setShowOfficeModal(false)} className="px-5 py-3 text-xs font-black uppercase tracking-widest text-gray-500">Cancel</button>
            <button type="submit" disabled={savingOffice} className="rounded-lg bg-primary-900 px-6 py-3 text-xs font-black uppercase tracking-widest text-white disabled:opacity-50">
              {savingOffice ? "Saving..." : "Create Office"}
            </button>
          </div>
        </form>
      </CustomModal>
    </div>
  );
};

export default OfficeHolds;

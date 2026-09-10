import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Card } from "flowbite-react";
import { ClipboardList, Plus, PencilLine, Trash2, Building2, Globe, ShieldAlert, UserCircle2 } from "lucide-react";
import { api, type RequirementDefinitionItem } from "../../services/api";
import { useToast } from "../../context/ToastContext";
import RequirementDefinitionModal from "../../components/admin/RequirementDefinitionModal";

type ReqCategory = "ADMINISTRATIVE" | "DEPARTMENTAL" | "ORGANIZATION";

const CATEGORY_BADGES: Record<ReqCategory, string> = {
  ADMINISTRATIVE: "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/30",
  DEPARTMENTAL: "bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/30",
  ORGANIZATION: "bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 border-purple-100 dark:border-purple-900/30",
};

const CategoryBadge: React.FC<{ category: string }> = ({ category }) => {
  const badge = CATEGORY_BADGES[category as ReqCategory] ?? CATEGORY_BADGES.ADMINISTRATIVE;
  return (
    <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${badge}`}>
      {category}
    </span>
  );
};

const Settings: React.FC = () => {
  const toast = useToast();
  const [reqs, setReqs] = useState<RequirementDefinitionItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<RequirementDefinitionItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchReqs = useCallback(async () => {
    try {
      const data = await api.settings.getRequirements();
      setReqs(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load requirement definitions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchReqs();
  }, [fetchReqs]);

  const handleSave = async (data: {
    name: string;
    description?: string | null;
    category: ReqCategory;
    targetCourse?: string | null;
    isMandatory: boolean;
  }) => {
    setSaving(true);
    setLoadError(null);
    try {
      if (editing) {
        await api.settings.updateRequirement(editing.id, data);
        toast.success("Requirement Updated", data.name);
      } else {
        await api.settings.createRequirement(data);
        toast.success("Requirement Created", data.name);
      }
      setShowModal(false);
      setEditing(null);
      await fetchReqs();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to save requirement");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (req: RequirementDefinitionItem) => {
    const confirmed = window.confirm(
      `Delete "${req.name}"? This will remove it from all student records. This cannot be undone.`
    );
    if (!confirmed) return;
    setDeleting(req.id);
    setLoadError(null);
    try {
      try {
        await api.settings.deleteRequirement(req.id);
      } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if (message.includes("assigned") && message.includes("force")) {
          const force = window.confirm(
            `${message}\n\nForce delete anyway? Existing student records will be cascade-removed.`
          );
          if (force) {
            await api.settings.deleteRequirement(req.id, true);
          } else {
            setLoadError(message);
            return;
          }
        } else {
          throw err;
        }
      }
      toast.success("Requirement Deleted", req.name);
      await fetchReqs();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to delete requirement");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20">
      {/* Header */}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-6">
          <div className="p-4 rounded-2xl bg-primary-900/5 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400">
            <ClipboardList size={32} />
          </div>
          <div className="text-left">
            <h1 className="text-4xl font-black text-gray-900 dark:text-gray-100 tracking-tighter uppercase">
              Settings
            </h1>
            <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
              Global requirement definitions
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <Link
            to="/settings"
            className="inline-flex items-center gap-2 rounded-2xl bg-gray-50 dark:bg-gray-800 px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 hover:text-primary-900 dark:hover:text-primary-400 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            <UserCircle2 size={16} />
            Account Preferences
          </Link>
          <button
            type="button"
            onClick={() => { setEditing(null); setShowModal(true); }}
            className="inline-flex items-center justify-center gap-3 rounded-2xl bg-primary-900 dark:bg-primary-800 px-8 py-4 text-xs font-black uppercase tracking-widest text-white transition hover:bg-black dark:hover:bg-primary-700 shadow-lg shadow-primary-900/20"
          >
            <Plus className="h-5 w-5" />
            Add Requirement
          </button>
        </div>
      </div>

      <Card className="border-none shadow-sm overflow-hidden p-0 bg-white dark:bg-gray-900">
        <div className="border-b border-gray-50 dark:border-gray-800 px-10 py-8 text-left">
          <h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 tracking-tight uppercase">
            Requirement Definitions
          </h2>
          <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
            Global SAS requirements and org-scoped custom rules
          </p>
        </div>

        {loadError && (
          <div className="px-10 py-4 bg-red-50/70 dark:bg-red-900/10 border-b border-red-100 dark:border-red-900/20 text-left">
            <p className="text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-wider">{loadError}</p>
          </div>
        )}

        <div className="overflow-x-auto">
          {loading ? (
            <div className="px-10 py-20 text-center">
              <p className="text-lg font-black text-gray-400 uppercase tracking-tight">Loading requirements…</p>
            </div>
          ) : (reqs ?? []).length === 0 ? (
            <div className="px-10 py-20 text-center">
              <ShieldAlert size={48} className="mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-black text-gray-400 uppercase tracking-tight">No Requirements Defined</p>
              <p className="text-sm font-bold text-gray-400 dark:text-gray-500 uppercase tracking-widest mt-1">
                Start by adding a new global requirement
              </p>
            </div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-50 dark:border-gray-800">
                  <th className="px-10 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Name</th>
                  <th className="px-4 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Category</th>
                  <th className="px-4 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Scope</th>
                  <th className="px-4 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Target Course</th>
                  <th className="px-4 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400">Mandatory</th>
                  <th className="px-10 py-5 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {(reqs ?? []).map((req) => (
                  <tr key={req.id} className="group hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-10 py-6">
                      <div className="flex items-center gap-3">
                        {req.orgId ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-900/20 text-[9px] font-black uppercase text-purple-600 dark:text-purple-400 tracking-widest border border-purple-100 dark:border-purple-900/30">
                            <Building2 size={11} />
                            {req.orgCode}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 dark:bg-gray-800 text-[9px] font-black uppercase text-gray-500 dark:text-gray-400 tracking-widest border border-gray-100 dark:border-gray-700">
                            <Globe size={11} />
                            Global
                          </span>
                        )}
                        <span className="text-sm font-black text-gray-900 dark:text-gray-100 tracking-tight">
                          {req.name}
                        </span>
                      </div>
                      {req.description && (
                        <p className="mt-1 text-xs font-bold text-gray-400 dark:text-gray-500 tracking-wide">
                          {req.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-6">
                      <CategoryBadge category={req.category} />
                    </td>
                    <td className="px-4 py-6 text-xs font-bold text-gray-500 dark:text-gray-400">
                      {req.orgName ?? "All Students"}
                    </td>
                    <td className="px-4 py-6 text-xs font-bold text-gray-500 dark:text-gray-400">
                      {req.targetCourse ?? "All"}
                    </td>
                    <td className="px-4 py-6">
                      {req.isMandatory ? (
                        <span className="text-[9px] font-black uppercase tracking-widest text-green-600 dark:text-green-400">
                          Mandatory
                        </span>
                      ) : (
                        <span className="text-[9px] font-black uppercase tracking-widest text-gray-400">
                          Optional
                        </span>
                      )}
                    </td>
                    <td className="px-10 py-6">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => { setEditing(req); setShowModal(true); }}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 hover:border-primary-200 transition-all"
                        >
                          <PencilLine size={13} />
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(req)}
                          disabled={deleting === req.id}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-700 text-[10px] font-black uppercase tracking-widest text-red-400 dark:text-red-500 hover:text-red-600 hover:border-red-100 dark:hover:border-red-900/30 transition-all disabled:opacity-50"
                        >
                          <Trash2 size={13} />
                          {deleting === req.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <RequirementDefinitionModal
        show={showModal}
        onClose={() => { setShowModal(false); setEditing(null); }}
        onSave={handleSave}
        editing={editing}
        saving={saving}
      />
    </div>
  );
};

export default Settings;
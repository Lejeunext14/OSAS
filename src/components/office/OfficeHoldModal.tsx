import React, { useEffect, useState } from "react";
import { Search, ShieldAlert } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { api, type AcademicTermRecord, type OfficeStudentSearchResult, type OfficeUnitRecord } from "../../services/api";
import { useToast } from "../../context/ToastContext";

interface OfficeHoldModalProps {
  show: boolean;
  onClose: () => void;
  onCreated: () => void;
  offices: OfficeUnitRecord[];
  fixedOfficeId?: string;
}

const inputClass =
  "w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900/10";

const OfficeHoldModal: React.FC<OfficeHoldModalProps> = ({
  show,
  onClose,
  onCreated,
  offices,
  fixedOfficeId,
}) => {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<OfficeStudentSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<OfficeStudentSearchResult | null>(null);
  const [officeId, setOfficeId] = useState(fixedOfficeId || offices[0]?.id || "");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [termId, setTermId] = useState("");
  const [terms, setTerms] = useState<AcademicTermRecord[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show) return;
    setSearch("");
    setResults([]);
    setSelectedStudent(null);
    setOfficeId(fixedOfficeId || offices[0]?.id || "");
    setReason("");
    setNotes("");
    setTermId("");
    api.terms.getAll().then(setTerms).catch(() => setTerms([]));
  }, [show, fixedOfficeId, offices]);

  useEffect(() => {
    if (!show) return;
    const query = search.trim();
    if (query.length < 2) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearching(true);
      api.officeHolds.searchStudents(query)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, show]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent) {
      toast.error("Select a student", "Search by student ID or name first.");
      return;
    }
    if (!officeId) {
      toast.error("Select an office");
      return;
    }
    if (!reason.trim()) {
      toast.error("Hold reason is required");
      return;
    }

    setSaving(true);
    try {
      await api.officeHolds.create({
        studentId: selectedStudent.id,
        officeId,
        termId: termId || null,
        reason: reason.trim(),
        notes: notes.trim() || undefined,
      });
      toast.success("Office Hold Placed", `${selectedStudent.name || selectedStudent.schoolId} is now blocked.`);
      onCreated();
      onClose();
    } catch (err) {
      toast.error("Could Not Place Hold", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <CustomModal
      show={show}
      onClose={onClose}
      title="Place Office Hold"
      subtitle="Cross-office clearance accountability"
      icon={ShieldAlert}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">
            Student
          </label>
          {selectedStudent ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-primary-100 dark:border-primary-900/40 bg-primary-50/50 dark:bg-primary-900/10 p-4">
              <div>
                <p className="text-sm font-black text-gray-900 dark:text-white">{selectedStudent.name}</p>
                <p className="text-xs font-bold text-gray-500 dark:text-gray-400">
                  {selectedStudent.schoolId} · {selectedStudent.course || "No course"} · {selectedStudent.yearLevel || "—"} {selectedStudent.section || ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="text-xs font-black uppercase tracking-widest text-primary-900 dark:text-primary-300"
              >
                Change
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className={`${inputClass} pl-10`}
                  placeholder="Search by student ID or name..."
                />
              </div>
              {searching && <p className="text-xs font-bold text-gray-400">Searching...</p>}
              {!searching && search.trim().length >= 2 && results.length === 0 && (
                <p className="text-xs font-bold text-gray-400">No matching student.</p>
              )}
              {results.length > 0 && (
                <div className="max-h-52 overflow-y-auto rounded-lg border border-gray-100 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
                  {results.map((student) => (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => {
                        setSelectedStudent(student);
                        setResults([]);
                        setSearch("");
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                    >
                      <p className="text-sm font-black text-gray-900 dark:text-white">{student.name}</p>
                      <p className="text-xs font-bold text-gray-500 dark:text-gray-400">
                        {student.schoolId} · {student.course || "No course"} · {student.yearLevel || "—"} {student.section || ""}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">
              Office
            </label>
            <select
              value={officeId}
              onChange={(e) => setOfficeId(e.target.value)}
              disabled={Boolean(fixedOfficeId)}
              className={inputClass}
            >
              <option value="">Select office</option>
              {offices.map((office) => (
                <option key={office.id} value={office.id}>{office.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">
              Applies To
            </label>
            <select value={termId} onChange={(e) => setTermId(e.target.value)} className={inputClass}>
              <option value="">All terms</option>
              {terms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.academicYear} {term.term.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">
            Reason
          </label>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={inputClass}
            placeholder="e.g. Unsettled clinic fee / missing admission slip"
            required
          />
        </div>

        <div>
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">
            Notes <span className="font-bold text-gray-300">(optional)</span>
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className={inputClass}
            placeholder="Additional context for SAS and the student..."
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-lg text-xs font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-lg bg-primary-900 text-white text-xs font-black uppercase tracking-widest hover:bg-primary-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Place Hold"}
          </button>
        </div>
      </form>
    </CustomModal>
  );
};

export default OfficeHoldModal;

import React, { useEffect, useState } from "react";
import { Button, Label, TextInput } from "flowbite-react";
import { ClipboardList } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import type { RequirementDefinitionItem } from "../../services/api";

const KNOWN_COURSES = ["BSIT", "BEEd", "BSOA", "BSBA-FM", "BSBA-OM"];

type ReqCategory = "ADMINISTRATIVE" | "DEPARTMENTAL" | "ORGANIZATION";

const CATEGORY_LABELS: Record<ReqCategory, string> = {
  ADMINISTRATIVE: "Administrative",
  DEPARTMENTAL: "Departmental",
  ORGANIZATION: "Organization",
};

interface RequirementDefinitionModalProps {
  show: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    description?: string | null;
    category: ReqCategory;
    targetCourse?: string | null;
    targetStatus?: 'ACTIVE' | 'DROPPED' | 'GRADUATED' | 'ON_LEAVE' | null;
    isMandatory: boolean;
  }) => void;
  editing?: RequirementDefinitionItem | null;
  saving?: boolean;
}

const RequirementDefinitionModal: React.FC<RequirementDefinitionModalProps> = ({
  show,
  onClose,
  onSave,
  editing,
  saving = false,
}) => {
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "ADMINISTRATIVE" as ReqCategory,
    targetCourse: "",
    targetStatus: "",
    isMandatory: true,
  });

  useEffect(() => {
    if (!show) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(
      editing
        ? {
            name: editing.name,
            description: editing.description ?? "",
            category: editing.category as ReqCategory,
            targetCourse: editing.targetCourse ?? "",
            targetStatus: editing.targetStatus ?? "",
            isMandatory: editing.isMandatory,
          }
        : {
            name: "",
            description: "",
            category: "ADMINISTRATIVE",
            targetCourse: "",
            targetStatus: "",
            isMandatory: true,
          }
    );
  }, [editing, show]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      name: form.name.trim(),
      description: form.description.trim() || null,
      category: form.category,
      targetCourse: form.targetCourse || null,
      targetStatus: (form.targetStatus || null) as 'ACTIVE' | 'DROPPED' | 'GRADUATED' | 'ON_LEAVE' | null,
      isMandatory: form.isMandatory,
    });
  };

  const labelClass =
    "text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1";
  const inputClass =
    "[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100 dark:[&>div>input]:placeholder-gray-500";
  const selectClass =
    "w-full rounded-2xl border-none bg-gray-50/50 p-4 text-sm font-bold dark:bg-gray-800/50 dark:text-gray-100 focus:ring-2 focus:ring-primary-900/10 transition-all cursor-pointer";

  return (
    <CustomModal
      show={show}
      onClose={onClose}
      title={editing ? "Edit Requirement" : "New Requirement"}
      subtitle={editing ? "Update requirement definition" : "Define a global requirement"}
      icon={ClipboardList}
    >
      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="space-y-6 text-left">
          <div className="space-y-3">
            <Label className={labelClass}>Requirement Name</Label>
            <TextInput
              placeholder="e.g. Updated Student Clearance Slip"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="space-y-3">
            <Label className={labelClass}>Description</Label>
            <TextInput
              placeholder="Short instruction for students (optional)"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="space-y-3">
            <Label className={labelClass}>Category</Label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as ReqCategory })}
              className={selectClass}
            >
              {(Object.keys(CATEGORY_LABELS) as ReqCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            <Label className={labelClass}>Target Course</Label>
            <select
              value={form.targetCourse}
              onChange={(e) => setForm({ ...form, targetCourse: e.target.value })}
              className={selectClass}
            >
              <option value="">All Courses</option>
              {KNOWN_COURSES.map((course) => (
                <option key={course} value={course}>
                  {course}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            <Label className={labelClass}>Target Student Status</Label>
            <select
              value={form.targetStatus}
              onChange={(e) => setForm({ ...form, targetStatus: e.target.value })}
              className={selectClass}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="GRADUATED">Graduated / Alumni</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="DROPPED">Dropped</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setForm({ ...form, isMandatory: !form.isMandatory })}
            className="flex items-center justify-between w-full p-5 rounded-2xl bg-gray-50/50 dark:bg-gray-800/50 border border-gray-50 dark:border-gray-800 hover:border-primary-100 dark:hover:border-primary-800 transition-all"
          >
            <div className="text-left">
              <p className="text-xs font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
                Mandatory
              </p>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">
                Required for all students in scope
              </p>
            </div>
            <span
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                form.isMandatory ? "bg-primary-900" : "bg-gray-200 dark:bg-gray-700"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                  form.isMandatory ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </span>
          </button>
        </div>

        <div className="flex gap-4 pt-4">
          <Button
            color="gray"
            onClick={onClose}
            className="flex-1 rounded-2xl border-none bg-gray-500 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest h-12"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving}
            className="flex-1 bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest h-12 shadow-lg shadow-primary-900/20"
          >
            {saving ? "Saving..." : editing ? "Save Changes" : "Create Requirement"}
          </Button>
        </div>
      </form>
    </CustomModal>
  );
};

export default RequirementDefinitionModal;
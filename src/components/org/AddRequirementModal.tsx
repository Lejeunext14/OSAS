import React, { useState } from "react";
import { Button, Label, TextInput, Select } from "flowbite-react";
import { ClipboardList } from "lucide-react";
import CustomModal from "../shared/CustomModal";

export interface OrgRequirementForm {
  name: string;
  description: string;
}

interface AddRequirementModalProps {
  show: boolean;
  onClose: () => void;
  onSave: (data: OrgRequirementForm) => void;
  editRequirement?: {
    id: string;
    name: string;
    description?: string | null;
  } | null;
  saving?: boolean;
}

const TYPE_OPTIONS = ["Document", "Digital ID", "Payment Receipt", "Form Entry"];

const AddRequirementModal: React.FC<AddRequirementModalProps> = ({ show, onClose, onSave, editRequirement, saving = false }) => {
  const [form, setForm] = useState({
    name: "",
    type: "Document",
    notes: "",
  });

  React.useEffect(() => {
    if (show) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm(
        editRequirement
          ? { name: editRequirement.name, type: "Document", notes: editRequirement.description ?? "" }
          : { name: "", type: "Document", notes: "" }
      );
    }
  }, [editRequirement, show]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const desc = form.notes.trim()
      ? `${form.type} — ${form.notes.trim()}`
      : form.type;
    onSave({ name: form.name.trim(), description: desc });
    onClose();
  };

  return (
    <CustomModal
      show={show}
      onClose={onClose}
      title={editRequirement ? "Edit Requirement" : "New Requirement"}
      subtitle={editRequirement ? "Update requirements rule" : "Define mandatory file"}
      icon={ClipboardList}
    >
      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="space-y-6 text-left">
          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Requirement Name</Label>
            <TextInput
              placeholder="e.g. Student ID Copy"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100"
            />
          </div>

          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Type</Label>
            <Select
              required
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="[&>div>select]:rounded-2xl [&>div>select]:border-none [&>div>select]:bg-gray-50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:text-gray-100"
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </div>

          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Instructions / Description</Label>
            <TextInput
              placeholder="Provide context for students..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100"
            />
          </div>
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
            {saving ? "Saving..." : editRequirement ? "Update" : "Create"}
          </Button>
        </div>
      </form>
    </CustomModal>
  );
};

export default AddRequirementModal;
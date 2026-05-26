import React, { useState } from "react";
import { Button, Label, TextInput, Select } from "flowbite-react";
import { ClipboardList } from "lucide-react";
import CustomModal from "../shared/CustomModal";

export interface Requirement {
  id: string;
  name: string;
  type: string;
  description: string;
}

interface AddRequirementModalProps {
  show: boolean;
  onClose: () => void;
  onAdd: (requirement: Omit<Requirement, 'id'>) => void;
  editRequirement?: Requirement | null;
}

const AddRequirementModal: React.FC<AddRequirementModalProps> = ({ show, onClose, onAdd, editRequirement }) => {
  const [formData, setFormData] = useState({
    name: "",
    type: "Document",
    description: "Required for student compliance review"
  });

  React.useEffect(() => {
    if (editRequirement) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData({
        name: editRequirement.name,
        type: editRequirement.type,
        description: editRequirement.description
      });
    } else {
      setFormData({
        name: "",
        type: "Document",
        description: "Required for student compliance review"
      });
    }
  }, [editRequirement, show]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd(formData);
    onClose();
  };

  return (
    <CustomModal
      show={show}
      onClose={onClose}
      title={editRequirement ? "Edit Requirement" : "New Requirement"}
      subtitle={editRequirement ? "Update compliance parameter" : "Define mandatory student file"}
      icon={ClipboardList}
    >
      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="space-y-6 text-left">
          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Requirement Name</Label>
            <TextInput 
              placeholder="e.g. Student ID Copy" 
              required 
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              className="[&>div>input]:rounded-2xl [&>div>input]:border-gray-100 [&>div>input]:bg-gray-50/50 [&>div>input]:p-4 [&>div>input]:text-sm [&>div>input]:font-bold dark:[&>div>input]:bg-gray-800/50 dark:[&>div>input]:border-gray-700 dark:[&>div>input]:text-gray-100"
            />
          </div>

          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Type</Label>
            <Select 
              required
              value={formData.type}
              onChange={(e) => setFormData({...formData, type: e.target.value})}
              className="[&>div>select]:rounded-2xl [&>div>select]:border-none [&>div>select]:bg-gray-50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:text-gray-100"
            >
              <option>Document</option>
              <option>Digital ID</option>
              <option>Payment Receipt</option>
              <option>Form Entry</option>
            </Select>
          </div>

          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Instructions / Description</Label>
            <TextInput 
              placeholder="Provide context for students..." 
              required 
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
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
            className="flex-1 bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest h-12 shadow-lg shadow-primary-900/20"
          >
            {editRequirement ? "Update" : "Create"}
          </Button>
        </div>
      </form>
    </CustomModal>
  );
};

export default AddRequirementModal;

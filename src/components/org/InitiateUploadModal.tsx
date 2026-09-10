import React, { useState, useRef } from "react";
import { Button, Label, Select } from "flowbite-react";
import { Upload, X, CheckCircle2 } from "lucide-react";
import CustomModal from "../shared/CustomModal";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export interface Submission {
  id: string;
  file: string;
  destination: string;
  status: "Submitted" | "Received" | "Draft";
  timestamp: string;
}

interface InitiateUploadModalProps {
  show: boolean;
  onClose: () => void;
  onUpload: (submission: { file: File; destination: string }) => void;
}

const InitiateUploadModal: React.FC<InitiateUploadModalProps> = ({ show, onClose, onUpload }) => {
  const [formData, setFormData] = useState<{ file: File | null; destination: string; sizeWarning?: boolean }>({
    file: null,
    destination: "SAS"
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.file) return;
    onUpload({ file: formData.file, destination: formData.destination });
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > MAX_FILE_SIZE) {
        // Show error but still allow selection (server accepts up to 50MB)
        setFormData({...formData, file, sizeWarning: true});
      } else {
        setFormData({...formData, file, sizeWarning: false});
      }
    } else {
      setFormData({...formData, file: null, sizeWarning: false});
    }
  };

  return (
    <CustomModal
      show={show}
      onClose={onClose}
      title="Upload Document"
      subtitle="Submit organization records for review"
      icon={Upload}
    >
      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="space-y-6 text-left">
          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Select File</Label>
            
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileChange}
              className="hidden"
              required
            />

            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`relative cursor-pointer group transition-all duration-300 ${
                formData.file 
                  ? 'border-primary-900/20 bg-primary-50/30 dark:bg-primary-900/10' 
                  : 'border-dashed border-2 border-gray-200 dark:border-gray-800 hover:border-primary-900/40 hover:bg-gray-50 dark:hover:bg-gray-800/50'
              } rounded-[2rem] p-10 text-center`}
            >
{formData.file ? (
                <div className="space-y-4 animate-in zoom-in-95 duration-300">
                  <div className="mx-auto w-16 h-16 rounded-2xl bg-white dark:bg-gray-900 flex items-center justify-center text-primary-900 dark:text-primary-400 shadow-xl shadow-primary-900/10">
                    <CheckCircle2 size={32} />
                  </div>
                  <div>
                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight truncate px-4">{formData.file.name}</p>
                    {formData.sizeWarning && (
                      <p className="text-[10px] font-black text-red-500 uppercase tracking-widest mt-1">
                        File size exceeds 10MB limit
                      </p>
                    )}
                    <button 
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setFormData({...formData, file: null}); }}
                      className="mt-2 text-[10px] font-black text-red-500 uppercase tracking-widest flex items-center gap-1 mx-auto hover:text-red-600"
                    >
                      <X size={12} /> Remove File
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="mx-auto w-16 h-16 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-gray-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors">
                    <Upload size={32} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">Click to browse</p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">CSV, PDF, or XLSX up to 10MB</p>
                    {formData.sizeWarning && (
                      <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest">File must be under 10MB</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 ml-1">Routing Destination</Label>
            <Select 
              required
              value={formData.destination}
              onChange={(e) => setFormData({...formData, destination: e.target.value})}
              className="[&>div>select]:rounded-2xl [&>div>select]:border-none [&>div>select]:bg-gray-50 [&>div>select]:p-4 [&>div>select]:text-sm [&>div>select]:font-bold dark:[&>div>select]:bg-gray-800 dark:[&>div>select]:text-gray-100"
            >
              <option>SAS</option>
              <option>Admin</option>
            </Select>
          </div>
        </div>

        <div className="flex gap-4 pt-4">
          <Button
            color="gray"
            onClick={onClose}
            className="flex-1 rounded-2xl border-none bg-gray-100 dark:bg-gray-800 uppercase text-[10px] font-black tracking-widest h-12"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="flex-1 bg-primary-900 hover:bg-black rounded-2xl uppercase text-[10px] font-black tracking-widest h-12 shadow-lg shadow-primary-900/20 transition-all hover:scale-[1.02]"
          >
            Upload Document
          </Button>
        </div>
      </form>
    </CustomModal>
  );
};

export default InitiateUploadModal;

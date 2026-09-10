import React, { useRef, useState } from 'react';
import { Upload, X, CheckCircle2, AlertTriangle, Users } from 'lucide-react';
import CustomModal from './CustomModal';
import { api, type AttendanceImportResult, type CalendarEventItem } from '../../services/api';

interface AttendanceImportModalProps {
  show: boolean;
  event: CalendarEventItem | null;
  onClose: () => void;
}

type Step = 'pick' | 'result';

const AttendanceImportModal: React.FC<AttendanceImportModalProps> = ({ show, event, onClose }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<Step>('pick');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<AttendanceImportResult | null>(null);

  const reset = () => {
    setFile(null);
    setStep('pick');
    setSubmitting(false);
    setFormError(null);
    setResult(null);
  };

  const handleClose = () => {
    if (submitting) return;
    reset();
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    e.target.value = '';
    setFile(picked);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !event) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await api.calendar.importAttendance(event.id, file);
      setResult(res);
      setStep('result');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setSubmitting(false);
    }
  };

  const eventDate = event
    ? new Date(event.date).toLocaleDateString('en-PH', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return (
    <CustomModal
      show={show}
      onClose={handleClose}
      title="Import Attendance"
      subtitle={event ? `${event.title} — ${eventDate}` : 'Calendar Event'}
      icon={Users}
    >
      {step === 'pick' ? (
        <form onSubmit={handleSubmit} className="space-y-8 text-left">
          {/* Column format hint */}
          <div className="rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-100 dark:border-gray-700 px-6 py-5 space-y-2">
            <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">
              Expected columns
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'studentId', required: true },
                { label: 'status', required: false },
                { label: 'remarks', required: false },
              ].map(({ label, required }) => (
                <span
                  key={label}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                    required
                      ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 border-primary-200 dark:border-primary-800'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-600'
                  }`}
                >
                  {label}
                  {required && <span className="text-red-500 ml-0.5">*</span>}
                </span>
              ))}
            </div>
            <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 leading-relaxed">
              <span className="font-black text-gray-500 dark:text-gray-400">status</span> accepts:{' '}
              PRESENT, LATE, EXCUSED, ABSENT (or P / L / E / A). Defaults to PRESENT when blank.
              Accepts .csv or .xlsx files.
            </p>
          </div>

          {/* File drop zone */}
          <div>
            <input
              type="file"
              ref={fileInputRef}
              accept=".csv,.xlsx,.txt"
              className="hidden"
              onChange={handleFileChange}
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`relative cursor-pointer group transition-all duration-300 rounded-[2rem] p-10 text-center ${
                file
                  ? 'border border-primary-900/20 bg-primary-50/30 dark:bg-primary-900/10'
                  : 'border-2 border-dashed border-gray-200 dark:border-gray-700 hover:border-primary-900/40 hover:bg-gray-50 dark:hover:bg-gray-800/50'
              }`}
            >
              {file ? (
                <div className="space-y-4 animate-in zoom-in-95 duration-200">
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-white dark:bg-gray-900 flex items-center justify-center text-primary-900 dark:text-primary-400 shadow-xl shadow-primary-900/10">
                    <CheckCircle2 size={28} />
                  </div>
                  <div>
                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight truncate px-4">
                      {file.name}
                    </p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFile(null);
                        setFormError(null);
                      }}
                      className="mt-3 text-[10px] font-black text-red-500 hover:text-red-600 uppercase tracking-widest flex items-center gap-1 mx-auto"
                    >
                      <X size={12} /> Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-gray-400 group-hover:text-primary-900 dark:group-hover:text-primary-400 transition-colors">
                    <Upload size={28} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">
                      Click to browse
                    </p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                      CSV or XLSX up to 10 MB
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {formError ? (
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/10 rounded-2xl px-5 py-4">
              <AlertTriangle size={16} />
              <p className="text-xs font-bold">{formError}</p>
            </div>
          ) : null}

          <div className="flex gap-4 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 h-12 rounded-2xl bg-gray-100 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!file || submitting}
              className="flex-1 h-12 rounded-2xl bg-primary-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary-900/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Importing...' : 'Import Attendance'}
            </button>
          </div>
        </form>
      ) : (
        /* Result summary */
        <div className="space-y-8 text-left">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-green-50 dark:bg-green-900/20 border border-green-100 dark:border-green-900/30 px-6 py-5">
              <p className="text-[10px] font-black text-green-600 dark:text-green-400 uppercase tracking-widest mb-1">
                Processed
              </p>
              <p className="text-3xl font-black text-green-700 dark:text-green-300 tracking-tight">
                {result?.processed ?? 0}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-900/30 px-6 py-5">
              <p className="text-[10px] font-black text-amber-600 dark:text-amber-400 uppercase tracking-widest mb-1">
                Skipped
              </p>
              <p className="text-3xl font-black text-amber-700 dark:text-amber-300 tracking-tight">
                {result?.skipped ?? 0}
              </p>
            </div>
          </div>

          {result && result.errors.length > 0 ? (
            <div className="space-y-3">
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                Skipped rows
              </p>
              <div className="max-h-52 overflow-y-auto space-y-2">
                {result.errors.map((e, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700"
                  >
                    <AlertTriangle
                      size={14}
                      className="text-amber-500 shrink-0 mt-0.5"
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight truncate">
                        {e.schoolId}
                      </p>
                      <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider mt-0.5">
                        {e.reason}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex gap-4 pt-2">
            <button
              type="button"
              onClick={() => { reset(); }}
              className="flex-1 h-12 rounded-2xl bg-gray-100 dark:bg-gray-800 text-[10px] font-black uppercase tracking-widest text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
            >
              Import Another
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 h-12 rounded-2xl bg-primary-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-primary-900/20 transition-all"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </CustomModal>
  );
};

export default AttendanceImportModal;
